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

        console.log("owner id:", website.owner_id);
        console.log("req.user.userId:", req.user?.userId);

        if (website.owner_id !== req.user?.userId) {
            res.status(403).json({ error: 'You are not authorized to add moderators to this website' });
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

        // Update the website to add the user as a moderator
        await prisma.website.update({
            where: { id: websiteId },
            data: {
                moderators: {
                    connect: { user_id: user.user_id },
                },
            },
        });

        res.status(200).json({ message: 'Moderator added successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while adding the moderator' });
    }
});

export default router;