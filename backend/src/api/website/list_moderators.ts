import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { websiteId } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to add moderators.', status: 'error' });
        return
    }

    if (!websiteId) {
        res.status(400).json({ message: 'websiteId is a required field, but it is missing or invalid.', status: 'error' });
        return;
    }

    try {
        // first check if the req.user.userId is the owner of the website OR if the user is a moderator
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        // check if req.user.userId is a moderator
        const isModerator = await prisma.users.findFirst({
            where: {
                user_id: req.user.userId,
                moderatedWebsites: {
                    some: {
                        id: websiteId,
                    },
                },
            },
        });

        console.log("Is moderator:", isModerator);

        if (website.owner_id !== req.user?.userId && !isModerator) {
            res.status(403).json({ message: 'You are not authorized to view moderators for this website.', status: 'error' });
            return;
        }

        const moderatorsRaw = await prisma.users.findMany({
            where: {
                moderatedWebsites: {
                    some: {
                        id: websiteId,
                    },
                },
            },
            select: {
                user_id: true,
                user_name: true,
                user_display_name: true,
                user_pfp: true,
                user_email: true,
            },
        });

        const moderators = moderatorsRaw.map(mod => ({
            ...mod,
            role: mod.user_id === website.owner_id ? 'owner' : 'moderator',
            is_pending: false
        }));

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
            },
        });

        // extend moderators with invites, for each of invites, set is_pending to true, and set role: 'moderator'
        console.log(invites);
        const pendingModerators = invites.map(invite => ({
            user_id: invite.invited_user.user_id,
            user_name: invite.invited_user.user_name,
            user_display_name: invite.invited_user.user_display_name,
            user_pfp: invite.invited_user.user_pfp,
            user_email: "not_allowed",
            role: 'moderator',
            is_pending: true
        }));

        moderators.push(...pendingModerators);

        res.status(200).json({ moderators, message: 'Moderators retrieved successfully', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while adding the moderator', status: 'error' });
    }
});

export default router;