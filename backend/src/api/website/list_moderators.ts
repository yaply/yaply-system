import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { websiteId } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to view moderators/admins.', status: 'error' });
        return;
    }

    if (!websiteId) {
        res.status(400).json({ message: 'websiteId is required.', status: 'error' });
        return;
    }

    try {
        // Fetch website with owner, moderators, and admins
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
            select: {
                owner_id: true,
                moderators: { select: { user_id: true, user_name: true, user_display_name: true, user_pfp: true, user_email: true } },
                admins: { select: { user_id: true, user_name: true, user_display_name: true, user_pfp: true, user_email: true } },
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const requesterId = req.user.userId;
        const isOwner = website.owner_id === requesterId;
        const isModerator = website.moderators.some(mod => mod.user_id === requesterId);
        const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

        if (!isOwner && !isModerator && !isAdmin) {
            res.status(403).json({ message: 'You are not authorized to view moderators/admins for this website.', status: 'error' });
            return;
        }

        // Prepare moderators (exclude users who are admins)
        const moderators = website.moderators
            .filter(mod => !website.admins.some(admin => admin.user_id === mod.user_id))
            .map(mod => ({
                ...mod,
                role: mod.user_id === website.owner_id ? 'owner' : 'moderator',
                is_admin: false,
                is_pending: false,
            }));

        // Prepare admins (admins take precedence over moderator role)
        const admins = website.admins.map(admin => ({
            ...admin,
            role: 'admin',
            is_admin: true,
            is_pending: false,
        }));

        // Fetch pending invites
        const invites = await prisma.websiteModInvitations.findMany({
            where: { for_website_id: websiteId },
            select: {
                invited_user: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_display_name: true,
                        user_pfp: true,
                    },
                },
                invited_for: true, // "mod" or "admin"
            },
        });

        const pendingUsers = invites.map(invite => ({
            user_id: invite.invited_user.user_id,
            user_name: invite.invited_user.user_name,
            user_display_name: invite.invited_user.user_display_name,
            user_pfp: invite.invited_user.user_pfp,
            user_email: "not_allowed",
            role: invite.invited_for === 'admin' ? 'admin' : 'moderator',
            is_admin: invite.invited_for === 'admin',
            is_pending: true,
        }));

        // Combine all
        const allUsers = [...admins, ...moderators, ...pendingUsers];

        res.status(200).json({ moderators: allUsers, message: 'Moderators and admins retrieved successfully', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while fetching moderators/admins', status: 'error' });
    }
});

export default router;
