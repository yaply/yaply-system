import { Request, Response, Router } from "express";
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

router.post("/", authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { invitationId, response } = req.body;
    const userId = req.user?.userId;

    if (!invitationId) {
        res.status(400).json({ message: "invitationId is required", status: 'error' });
        return;
    }

    try {
        // Find the invitation including "invited_for"
        const invitation = await prisma.websiteModInvitations.findUnique({
            where: { id: invitationId },
            select: {
                id: true,
                invited_user_id: true,
                for_website_id: true,
                invited_for: true, // "mod" or "admin"
            },
        });

        if (!invitation) {
            res.status(404).json({ message: "Invitation not found", status: 'error' });
            return;
        }

        if (invitation.invited_user_id !== userId) {
            res.status(403).json({ message: "Not authorized for this invitation", status: 'error' });
            return;
        }

        if (response === 'accept') {
            const updateData: any = {
                moderators: { connect: { user_id: userId } }, // mods always get added to moderators
            };

            if (invitation.invited_for === 'admin') {
                // If invitation is for admin, also connect to admins
                updateData.admins = { connect: { user_id: userId } };
            }

            await prisma.website.update({
                where: { id: invitation.for_website_id },
                data: updateData,
            });
        }

        // Delete the invitation after responding
        await prisma.websiteModInvitations.delete({
            where: { id: invitationId },
        });

        res.json({ message: 'Invitation processed successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;