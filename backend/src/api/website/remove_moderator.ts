import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { websiteId, userName } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to add moderators.', status: 'error' });
        return
    }

    if (!websiteId || !userName) {
        res.status(400).json({ error: 'websiteId and userName are required fields, but are missing or invalid.' });
        return;
    }

    try {
        // first check if the req.user.userId is the owner of the website
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
        });

        if (!website) {
            res.status(404).json({ error: 'Website not found' });
            return;
        }

        if (website.owner_id !== req.user?.userId) {
            res.status(403).json({ error: 'You are not authorized to add moderators to this website' });
            return;
        }

        // DO NOT ALLOW owner to remove themselves as a moderator
        if (userName === req.user.userName) {
            res.status(400).json({ error: 'You cannot remove yourself as a moderator, as you are the website owner.' });
            return;
        }

        // Find the user by userName
        const user = await prisma.users.findUnique({
            where: { user_name: userName },
        });

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        // Update the website to remove the user as a moderator
        await prisma.website.update({
            where: { id: websiteId },
            data: {
                moderators: {
                    disconnect: { user_id: user.user_id },
                },
            },
        });

        // also delete all invitations user might have for the specific website instead of already being a moderator
        await prisma.websiteModInvitations.deleteMany({
            where: {
                invited_user_id: user.user_id,
                for_website_id: websiteId,
            },
        });

        res.status(200).json({ message: 'Moderator removed successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while removing the moderator' });
    }
});

export default router;