import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { websiteId, userName } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to remove users.', status: 'error' });
        return;
    }

    if (!websiteId || !userName) {
        res.status(400).json({ message: 'websiteId and userName are required.', status: 'error' });
        return;
    }

    try {
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
            select: {
                owner_id: true,
                admins: { select: { user_id: true } },
                moderators: { select: { user_id: true } },
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const requesterId = req.user.userId;

        // Find the target user
        const user = await prisma.users.findUnique({ where: { user_name: userName } });
        if (!user) {
            res.status(404).json({ message: 'User not found.', status: 'error' });
            return;
        }

        const isTargetOwner = website.owner_id === user.user_id;
        const isTargetAdmin = website.admins.some(a => a.user_id === user.user_id);
        const isTargetModerator = website.moderators.some(m => m.user_id === user.user_id);

        if (isTargetOwner) {
            res.status(400).json({ message: 'You cannot remove the owner.', status: 'error' });
            return;
        }

        const isRequesterOwner = website.owner_id === requesterId;
        const isRequesterAdmin = website.admins.some(a => a.user_id === requesterId);

        // Permission checks
        if (!isRequesterOwner && !(isRequesterAdmin && isTargetModerator)) {
            res.status(403).json({ message: 'You do not have permission to remove this user.', status: 'error' });
            return;
        }

        // Prepare disconnect data
        const disconnectData: any = {};
        if (isTargetModerator) disconnectData.moderators = { disconnect: { user_id: user.user_id } };
        if (isTargetAdmin) disconnectData.admins = { disconnect: { user_id: user.user_id } };

        // Update website
        await prisma.website.update({
            where: { id: websiteId },
            data: disconnectData,
        });

        // Delete pending invitations
        await prisma.websiteModInvitations.deleteMany({
            where: {
                invited_user_id: user.user_id,
                for_website_id: websiteId,
            },
        });

        res.status(200).json({ message: 'User removed successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while removing the user.', status: 'error' });
    }
});

export default router;
