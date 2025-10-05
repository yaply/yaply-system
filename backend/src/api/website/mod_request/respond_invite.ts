import { Request, Response, Router } from "express";
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post("/", authMiddleware, async (req: Request, res: Response) => {
    const { invitationId, response } = req.body;
    const userId = req.user?.userId;

    if (!invitationId) {
        res.status(400).json({ message: "invitationId is required", status: 'error' });
        return;
    }

    // Find the invitation
    const invitation = await prisma.websiteModInvitations.findUnique({
        where: { id: invitationId },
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
        // Add user as moderator
        await prisma.website.update({
            where: { id: invitation.for_website_id },
            data: {
                moderators: {
                    connect: { user_id: userId },
                },
            },
        });
    }

    // Delete the invitation
    await prisma.websiteModInvitations.delete({
        where: { id: invitationId },
    });

    res.json({ message: 'OK', status: 'success' });
});

export default router;