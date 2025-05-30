import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

// endpoint to mark all notifications as read
router.post('/', authMiddleware, async (req: Request, res: Response) => {
    try {
        await prisma.notification.updateMany({
            where: {
                user_id: req.user?.userId,
                read: false,
            },
            data: {
                read: true,
            },
        });

        res.status(200).json({ message: 'All notifications marked as read.', status: 'success' });
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' });
    }
});

export default router;