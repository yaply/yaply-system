import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// endpoint to mark all notifications as read
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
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