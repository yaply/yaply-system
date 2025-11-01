import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});


router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { warn_id } = req.body;
    const userId = req.user?.userId;

    if (!warn_id || !userId) {
        res.status(400).json({ message: 'Missing required arguments (warn_id).', status: 'error' });
        return;
    }

    // Find the warn belonging to the user
    const warn = await prisma.moderationHistory.findFirst({
        where: {
            id: warn_id,
            user_id: userId,
            type: "warning",
        },
    });

    if (!warn) {
        res.status(404).json({ message: 'Warn not found, or warn does not belong to you.', status: 'error' });
        return;
    }

    // Mark as read
    await prisma.moderationHistory.update({
        where: { id: warn_id },
        data: { is_read_if_warn: true },
    });

    res.json({ message: 'Marked as read.', status: 'error' });
});

export default router;
