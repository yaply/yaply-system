import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.get('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;

        const user = await prisma.users.findUnique({
            where: { user_id: userId },
            select: {
                has_colored_name_effect: true,
                name_color: true,
                glow_color: true,
                glow_enabled: true,
                glow_animation: true,
                enable_name_effect: true,
                avatar_border: true,
            }
        });

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.json({
            has_colored_name_effect: !!user.has_colored_name_effect,
            name_color: user.name_color || null,
            glow_color: user.glow_color || null,
            glow_enabled: !!user.glow_enabled,
            glow_animation: user.glow_animation || null,
            enable_name_effect: !!user.enable_name_effect,
            avatar_border: user.avatar_border || null,
        });
    } catch (error) {
        res.status(500).json({ error: 'An error occurred while processing your request.' });
    }
});

export default router;
