import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.get('/', authMiddleware, async (req: Request, res: Response) => {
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
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
