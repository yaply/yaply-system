import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { websiteId } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to leave your position as a moderator from a website.', status: 'error' });
        return;
    }

    if (!websiteId) {
        res.status(400).json({ message: 'websiteId is required.', status: 'error' });
        return;
    }

    try {
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
            select: {
                owner_id: true,
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        // DO NOT ALLOW owner to remove themselves
        if (website.owner_id === req.user.userId) {
            res.status(400).json({ message: 'You cannot remove yourself as a moderator, as you are the website owner.', status: 'error' });
            return;
        }

        // Disconnect user from moderators and admins
        await prisma.website.update({
            where: { id: websiteId },
            data: {
                moderators: {
                    disconnect: { user_id: req.user.userId },
                },
                admins: {
                    disconnect: { user_id: req.user.userId },
                },
            },
        });

        res.status(200).json({ message: 'Successfully left your position as a moderator/admin.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while removing you from the moderator/admin position.', status: 'error' });
    }
});

export default router;
