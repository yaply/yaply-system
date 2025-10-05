import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { websiteId } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to leave your position as a moderator from a certain website.', status: 'error' });
        return
    }

    if (!websiteId) {
        res.status(400).json({ error: 'websiteId is a required field, but is missing or invalid.' });
        return;
    }

    try {
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
        });

        if (!website) {
            res.status(404).json({ error: 'Website not found' });
            return;
        }


        // DO NOT ALLOW owner to remove themselves as a moderator
        if (website.owner_id === req.user.userName) {
            res.status(400).json({ error: 'You cannot remove yourself as a moderator, as you are the website owner.' });
            return;
        }

        // Find the user by userName
        const user = await prisma.users.findUnique({
            where: { user_id: req.user.userId },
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

        res.status(200).json({ message: 'Successfully left your position as a moderator.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while removing you from the moderator position.' });
    }
});

export default router;