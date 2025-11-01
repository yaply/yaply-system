import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Endpoint to ban a user from a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, user_id, banned_user_id, ban_reason, ban_permanent, ban_for_time, delete_comments, comment_id } = req.body as {
        website_id: string;
        user_id: string;
        banned_user_id: string;
        ban_reason?: string;
        ban_permanent: boolean;
        ban_for_time?: string;
        delete_comments?: string;
        comment_id: string;
    };

    console.log("Ban for time:", ban_for_time);
    console.log("Ban permanent:", ban_permanent);

    if (website_id === undefined || user_id === undefined || banned_user_id === undefined || ban_permanent === undefined || delete_comments === undefined) {
        res.status(400).json({ message: 'Missing required fields.', status: 'error' });
        return;
    }

    if (user_id !== req.user?.userId) {
        res.status(400).json({ message: 'You may not perform actions on behalf of another user.', status: 'error' });
        return;
    }

    try {
        // Check if the website exists and if the user is a moderator
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            include: { moderators: true },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const isModerator = website.moderators.some(moderator => moderator.user_id === req.user?.userId);

        if (!isModerator) {
            res.status(403).json({ message: 'You do not have permission to ban users on this website.', status: 'error' });
            return;
        }

        if (isModerator && website.moderators.some(moderator => moderator.user_id === banned_user_id)) {
            res.status(403).json({ message: 'You may not ban other moderators.', status: 'error' });
            return;
        }

        // Check if the user is already banned
        const existingBan = await prisma.websiteBan.findFirst({
            where: {
                website_id: website_id,
                user_id: banned_user_id,
            },
        });

        if (existingBan) {
            res.status(400).json({ message: 'User is already banned from this website.', status: 'error' });
            return;
        }

        const comment = await prisma.comment.findUnique({
            where: {
                id: Number(comment_id),
            },
            select: {
                content: true,
                attachment: true,
            },
        });

        let reason = ban_reason || 'No reason provided';
        reason += ` | Comment Content: ${comment?.content || 'No content'} | Attachment (if any): ${comment?.attachment || 'No attachment'}`;


        // Create a new ban entry
        const banData = {
            website_id: website_id,
            user_id: banned_user_id,
            reason: reason,
            unban_at: ban_permanent ? null : ban_for_time ? new Date(Date.now() + parseInt(ban_for_time) * 1000) : null,
            issued_by_id: req.user?.userId || null,
        };

        await prisma.websiteBan.create({
            data: banData,
        });

        if (delete_comments !== undefined && delete_comments !== "Don't delete comments") {
            // Parse the delete_comments duration
            const durationMapping: { [key: string]: number } = {
                "1 day": 1,
                "7 days": 7,
                "14 days": 14,
            };

            const daysToDelete = durationMapping[delete_comments];
            if (daysToDelete !== undefined) {
                const deleteBeforeDate = new Date();
                deleteBeforeDate.setDate(deleteBeforeDate.getDate() - daysToDelete);

                // Fetch comments by banned user within time range
                const comments = await prisma.comment.findMany({
                    where: {
                        commenter_id: banned_user_id,
                        commented_time: { gte: deleteBeforeDate },
                        commentSection: { website_id: website_id },
                    },
                });

                if (comments.length > 0) {
                    const now = new Date();
                    const unixNow = Math.floor(Date.now() / 1000);

                    // 1️⃣ Create moderation history logs
                    const validComments = comments.filter(c => c.commenter_id);
                    if (validComments.length > 0) {
                        await prisma.moderationHistory.createMany({
                            data: validComments.map(c => ({
                                type: 'delete',
                                issued_by_id: req.user?.userId || null, // use whoever issued the ban
                                website_id: website_id,
                                user_id: c.commenter_id!,
                                is_automatic: false,
                                reason: `Comment Content: ${c.content} | Attachment: ${c.attachment}`,
                                created_at: now,
                            })),
                        });
                    }

                    // 2️⃣ Resolve reports & auto-flags
                    await prisma.reports.updateMany({
                        where: { comment_id: { in: comments.map(c => c.id) }, website_id: website_id },
                        data: {
                            resolved: true,
                            resolved_at: unixNow,
                            resolved_action_taken: 'delete',
                            delete_at: unixNow + 3600 * 24,
                        },
                    });

                    await prisma.autoFlag.updateMany({
                        where: { comment_id: { in: comments.map(c => c.id) }, commentSection: { website_id: website_id } },
                        data: {
                            resolved: true,
                            resolved_at: unixNow,
                            resolved_action_taken: 'delete',
                            delete_at: unixNow + 3600 * 24,
                        },
                    });

                    // 3️⃣ Copy to DeletedComment table
                    const deletedComments = await Promise.all(
                        comments.map(c =>
                            prisma.deletedComment.create({
                                data: {
                                    original_comment_id: c.id,
                                    website_id: website_id,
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

                    // 4️⃣ Copy reports and auto-flags to deleted equivalents
                    const reports = await prisma.reports.findMany({
                        where: { comment_id: { in: comments.map(c => c.id) } },
                    });
                    const autoFlags = await prisma.autoFlag.findMany({
                        where: { comment_id: { in: comments.map(c => c.id) } },
                    });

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

                    // 5️⃣ Soft delete original comments
                    await prisma.comment.updateMany({
                        where: { id: { in: comments.map(c => c.id) }, commentSection: { website_id: website_id } },
                        data: { is_deleted: true, content: null, attachment: null, is_edited: false, commenter_id: null },
                    });
                }
            }
        }

        await prisma.moderationHistory.create({
            data: {
                website_id: banData.website_id,
                user_id: banned_user_id,
                issued_by_id: req.user?.userId || null,
                reason: reason,
                created_at: new Date(),
                type: ban_permanent ? 'ban' : 'mute',
            },
        });

        res.status(200).json({ message: 'User has been banned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;