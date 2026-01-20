import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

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
    const { userName, websiteId, invitedFor } = req.body;
    const requesterId = req.user?.userId;

    if (!userName || !websiteId || !invitedFor) {
        res.status(400).json({ message: 'userName, websiteId and invitedFor are required.', status: 'error' });
        return;
    }
    if (invitedFor !== "mod" && invitedFor !== "admin") {
        res.status(404).json({ message: 'Bad request', status: 'error' });
        return;
    }

    // Fetch website with owner and admins
    const website = await prisma.website.findUnique({
        where: { id: websiteId },
        select: {
            owner_id: true,
            moderators: { select: { user_id: true } },
            admins: { select: { user_id: true } },
        },
    });

    if (!website) {
        res.status(404).json({ message: 'Website not found.', status: 'error' });
        return;
    }

    const isOwner = website.owner_id === requesterId;
    const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

    if (!isOwner && !isAdmin) {
        res.status(403).json({ message: 'Forbidden: You do not have permission to invite users.', status: 'error' });
        return;
    }

    // Admins can only invite moderators
    if (isAdmin && invitedFor === 'admin') {
        res.status(403).json({ message: 'Admins can only invite moderators.', status: 'error' });
        return;
    }

    try {
        const user = await prisma.users.findUnique({ where: { user_name: userName }, select: { user_id: true } });

        if (!user || !website) {
            res.status(404).json({ message: 'User or Website not found.', status: 'error' });
            return;
        }

        // Check if the user is already a moderator or admin
        const alreadyModerator = website.moderators.some(mod => mod.user_id === user.user_id);
        const alreadyAdmin = website.admins.some(admin => admin.user_id === user.user_id);

        if (alreadyModerator || alreadyAdmin) {
            res.status(400).json({ message: 'User is already a moderator or admin for this website.', status: 'error' });
            return;
        }


        await prisma.websiteModInvitations.create({
            data: {
                invited_user_id: user.user_id,
                for_website_id: websiteId,
                invited_for: invitedFor,
            },
        });

        res.json({ message: 'Invitation sent successfully.', status: 'success' });
        return;
    } catch (error) {
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
        return;
    }
});

export default router;