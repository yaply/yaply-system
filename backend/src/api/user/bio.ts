import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authLimiter, async (req: Request, res: Response) => {
    try {
        const { username } = req.body as {
            username: string;
        }

        if (!username) {
            res.status(400).json({ message: 'Missing required arguments.', status: 'error' })
            return;
        }

        // Select user info
        const userInfo = await prisma.users.findFirst({
            where: {
                user_name: username
            },
            select: {
                user_bio: true,
            }
        })

        if (!userInfo) {
            res.status(404).json({ message: 'User not found.', status: 'error' });
            return;
        }
        res.status(200).json({
            userInfo: userInfo,
        })
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' })
        return;
    }
});

export default router;