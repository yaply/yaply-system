import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { userId, websiteId } = req.body;

    if (!userId || !websiteId) {
        res.status(400).json({ message: 'Missing required arguments userId or websiteId.', status: 'error' });
        return;
    }

    try {
        const modHistory = await prisma.moderationHistory.findMany({
            where: {
                user_id: userId,
                website_id: websiteId,
            },
            select: {
                id: true,
                type: true,
                issued_by_id: true,
                is_automatic: true,
                reason: true,
                created_at: true,
                issued_by: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_display_name: true,
                    }
                }
            },
            orderBy: {
                created_at: 'desc',
            }
        });

        res.json({ status: 'success', data: modHistory });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Failed to fetch moderation history.', error: (error as Error).message });
    }
});

export default router;
