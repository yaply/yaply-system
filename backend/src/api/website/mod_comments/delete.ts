import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { commentIds, websiteId } = req.body;

    if (!Array.isArray(commentIds) || commentIds.length === 0 || !websiteId) {
        res.status(400).json({ message: 'Missing required arguments commentIds (array) or websiteId.', status: 'error' });
        return;
    }

    const userId = req.user?.userId;

    const hasPermission = await prisma.website.findFirst({
        where: {
            id: websiteId,
            OR: [
                {
                    moderators: {
                        some: { user_id: userId },
                    },
                },
                {
                    admins: {
                        some: { user_id: userId },
                    },
                },
            ],
        },
    });

    if (!hasPermission) {
        res.status(403).json({ message: 'Forbidden: Not a moderator for this website', status: 'error' });
        return;
    }

    const now = new Date(); // ✅ use Date instead of timestamp for Prisma DateTime

    // 2. Fetch all comments BEFORE deletion to record moderation history
    const comments = await prisma.comment.findMany({
        where: {
            id: { in: commentIds },
            commentSection: { website_id: websiteId }
        },
        select: {
            id: true,
            commenter_id: true,
            nested_level: true,
            content: true,
            attachment: true,
        }
    });

    // ✅ Create moderation history logs for deletion
    const validComments = comments.filter(c => c.commenter_id);

    if (validComments.length > 0) {
        await prisma.moderationHistory.createMany({
            data: validComments.map(c => ({
                type: 'delete',
                issued_by_id: userId!,
                website_id: websiteId,
                user_id: c.commenter_id!, // the commenter being moderated
                is_automatic: false,
                reason: `Comment Content: ${c.content} | Attachment (if any): ${c.attachment}`,
                created_at: now
            }))
        });
    }

    // 3. Resolve reports and auto-flags (mark them as "delete" resolved)
    const unixNow = Math.floor(Date.now() / 1000);

    await prisma.reports.updateMany({
        where: {
            comment_id: { in: commentIds },
            website_id: websiteId,
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: unixNow,
            resolved_action_taken: 'delete',
            delete_at: unixNow + 3600 * 24
        }
    });

    await prisma.autoFlag.updateMany({
        where: {
            comment_id: { in: commentIds },
            commentSection: { website_id: websiteId },
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: unixNow,
            resolved_action_taken: 'delete',
            delete_at: unixNow + 3600 * 24
        }
    });

    // 4. Delete or soft delete comments depending on nested_level
    const toDeleteIds = comments.filter(c => c.nested_level === 0).map(c => c.id);
    const toSoftDeleteIds = comments.filter(c => c.nested_level !== 0).map(c => c.id);

    // Hard delete root-level comments
    if (toDeleteIds.length > 0) {
        await prisma.comment.deleteMany({
            where: {
                id: { in: toDeleteIds },
                commentSection: { website_id: websiteId }
            }
        });
    }

    // Soft delete replies or nested comments
    if (toSoftDeleteIds.length > 0) {
        await prisma.comment.updateMany({
            where: {
                id: { in: toSoftDeleteIds },
                commentSection: { website_id: websiteId }
            },
            data: {
                is_deleted: true,
                content: null,
                attachment: null,
                is_edited: false,
                commenter_id: null
            }
        });
    }

    res.json({ message: 'Comments deleted.', status: 'success' });
});

export default router;
