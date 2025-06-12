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

    // 1. Check if user is a moderator for the website
    const userId = req.user?.userId;

    const isModerator = await prisma.website.findFirst({
        where: {
            id: websiteId,
            moderators: {
                some: {
                    user_id: userId
                }
            }
        }
    });

    if (!isModerator) {
        res.status(403).json({ message: 'Forbidden: Not a moderator for this website', status: 'error' });
        return;
    }

    const now = Math.floor(Date.now() / 1000);

    // 2. Delete comments by resolving their reports and auto_flags
    await prisma.reports.updateMany({
        where: {
            comment_id: { in: commentIds },
            website_id: websiteId,
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: now,
            resolved_action_taken: 'delete',
            delete_at: now + (3600 * 24)
        }
    });

    await prisma.autoFlag.updateMany({
        where: {
            comment_id: { in: commentIds },
            commentSection: {
                website_id: websiteId
            },
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: now,
            resolved_action_taken: 'delete',
            delete_at: now + (3600 * 24)
        }
    });

    // 3. Now actually delete comments
    await prisma.comment.deleteMany({
        where: {
            id: { in: commentIds },
            commentSection: {
                website_id: websiteId
            },
        }
    })

    res.json({ message: 'Comments approved.', status: 'success' });
});

export default router;
