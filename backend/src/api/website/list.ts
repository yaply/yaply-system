import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.get('/', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to view your websites.', status: 'error' });
        return;
    }

    try {
        const userId = req.user.userId;

        // Fetch websites the user owns
        const ownedWebsites = await prisma.website.findMany({
            where: { owner_id: userId },
            select: { id: true, url: true, name: true }
        });

        // Fetch websites where user is an admin but not owner
        const adminWebsites = await prisma.website.findMany({
            where: {
                admins: { some: { user_id: userId } },
                owner_id: { not: userId }
            },
            select: { id: true, url: true, name: true }
        });

        // Fetch websites the user moderates (but does not own or admin)
        const moderatedWebsites = await prisma.website.findMany({
            where: {
                moderators: { some: { user_id: userId } },
                owner_id: { not: userId },
                admins: { none: { user_id: userId } } // exclude sites where user is admin
            },
            select: { id: true, url: true, name: true }
        });

        res.json({
            status: 'success',
            ownedWebsites,
            adminWebsites,
            moderatedWebsites
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while viewing websites.', status: 'error' });
    }
});

export default router;
