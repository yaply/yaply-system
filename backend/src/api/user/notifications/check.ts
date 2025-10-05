import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', authMiddleware, async (req: Request, res: Response) => {
    try {
        const unread = await prisma.notification.findFirst({
            where: {
                user_id: req.user?.userId,
                read: false,
            },
            select: { id: true }, // only fetch the ID for efficiency
        });

        res.status(200).json({ hasUnread: !!unread });
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' });
    }
});

export default router;