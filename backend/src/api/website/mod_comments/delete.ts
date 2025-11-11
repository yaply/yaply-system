import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { commentIds, websiteId } = req.body;

    if (!Array.isArray(commentIds) || commentIds.length === 0 || !websiteId) {
        res.status(400).json({ message: 'Missing commentIds or websiteId.', status: 'error' });
        return;
    }

    const userId = req.user?.userId;

    const hasPermission = await prisma.website.findFirst({
        where: {
            id: websiteId,
            OR: [
                { moderators: { some: { user_id: userId } } },
                { admins: { some: { user_id: userId } } }
            ]
        }
    });

    if (!hasPermission) {
        res.status(403).json({ message: 'Forbidden: Not a moderator', status: 'error' });
        return;
    }

    const now = new Date();

    // 1️⃣ Fetch all comments BEFORE deletion
    const comments = await prisma.comment.findMany({
        where: { id: { in: commentIds } },
        include: { childComments: true }
    });

    const standaloneComments = comments.filter(c => !c.parent_comment_id && c.childComments.length === 0);
    const nonStandaloneComments = comments.filter(c => !standaloneComments.includes(c));

    // 2️⃣ Create moderation history logs
    const validComments = comments.filter(c => c.commenter_id);
    if (validComments.length > 0) {
        await prisma.moderationHistory.createMany({
            data: validComments.map(c => ({
                type: 'delete',
                issued_by_id: userId!,
                website_id: websiteId,
                user_id: c.commenter_id!,
                is_automatic: false,
                reason: `Comment Content: ${c.content} | Attachment: ${c.attachment}`,
                created_at: now
            }))
        });
    }

    // 3️⃣ Resolve reports and auto-flags
    const unixNow = Math.floor(Date.now() / 1000);
    await prisma.reports.updateMany({
        where: { comment_id: { in: commentIds }, website_id: websiteId },
        data: { resolved: true, resolved_at: unixNow, resolved_action_taken: 'delete', delete_at: unixNow + 3600 * 24 }
    });

    await prisma.autoFlag.updateMany({
        where: { comment_id: { in: commentIds }, commentSection: { website_id: websiteId } },
        data: { resolved: true, resolved_at: unixNow, resolved_action_taken: 'delete', delete_at: unixNow + 3600 * 24 }
    });
    //
    // 4️⃣ Copy comments to DeletedComment and get IDs
    const deletedComments = await Promise.all(
        comments.map(c =>
            prisma.deletedComment.create({
                data: {
                    original_comment_id: c.id,
                    website_id: websiteId,
                    comment_section_id: c.comment_section_id,
                    parent_comment_id: c.parent_comment_id,
                    nested_level_2_comment_id: c.nested_level_2_comment_id || "",
                    nested_level: c.nested_level,
                    upvotes: c.upvotes,
                    downvotes: c.downvotes,
                    relevance: c.relevance,
                    commented_time: c.commented_time,
                    commenter_id: c.commenter_id,
                    replying_to_id: c.replying_to_id,
                    attachment: c.attachment,
                    attachment_is_spoiler: c.attachment_is_spoiler || false,
                    content: c.content,
                    is_edited: c.is_edited || false,
                    is_deleted: true,
                    reply_count: c.reply_count,
                },
            })
        )
    );

    // 5️⃣ Fetch reports & auto_flags for these comments
    const reports = await prisma.reports.findMany({ where: { comment_id: { in: commentIds } } });
    const autoFlags = await prisma.autoFlag.findMany({ where: { comment_id: { in: commentIds } } });

    // 6️⃣ Insert reports into DeletedCommentReport
    if (reports.length > 0) {
        await Promise.all(
            reports.map(r => {
                const deletedComment = deletedComments.find(d => d.original_comment_id === r.comment_id);
                if (!deletedComment) return null;
                return prisma.deletedCommentReport.create({
                    data: {
                        deleted_comment_id: deletedComment.id,
                        report_reason: r.report_reason,
                        details: r.details,
                        created_at: new Date(Number(r.created_at) * 1000),
                        resolved: r.resolved,
                        resolved_action_taken: r.resolved_action_taken,
                        resolved_at: r.resolved_at ? Number(r.resolved_at) : null,
                        delete_at: r.delete_at ? Number(r.delete_at) : null,
                    },
                });
            })
        );
    }

    // 7️⃣ Insert auto_flags into DeletedCommentAutoFlag
    if (autoFlags.length > 0) {
        await Promise.all(
            autoFlags.map(f => {
                const deletedComment = deletedComments.find(d => d.original_comment_id === f.comment_id);
                if (!deletedComment) return null;
                return prisma.deletedCommentAutoFlag.create({
                    data: {
                        deleted_comment_id: deletedComment.id,
                        bad_words: f.bad_words ?? [],
                        resolved: f.resolved,
                        resolved_action_taken: f.resolved_action_taken,
                        resolved_at: f.resolved_at ? Number(f.resolved_at) : null,
                        delete_at: f.delete_at ? Number(f.delete_at) : null,
                    },
                });
            })
        );
    }

    // ⬅️ SOFT DELETE for comments that have replies or are replies
    if (nonStandaloneComments.length > 0) {
        await prisma.comment.updateMany({
            where: {
                id: { in: nonStandaloneComments.map(c => c.id) },
                commentSection: { website_id: websiteId }
            },
            data: { is_deleted: true, content: null, attachment: null, is_edited: false, commenter_id: null }
        });
    }

    // ⬅️ HARD DELETE for standalone comments
    if (standaloneComments.length > 0) {
        await prisma.comment.deleteMany({
            where: {
                id: { in: standaloneComments.map(c => c.id) },
                commentSection: { website_id: websiteId }
            }
        });
    }

    res.json({ message: 'Comments deleted and backed up.', status: 'success' });
});

export default router;
