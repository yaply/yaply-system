import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.get('/', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to view your websites.', status: 'error' });
        return
    }

    try {
        // Fetch websites the user owns
        const ownedWebsites = await prisma.website.findMany({
            where: { owner_id: req.user.userId },
            select: { id: true, url: true, name: true }
        });

        // Fetch websites the user moderates (but does not own)
        const moderatedWebsites = await prisma.website.findMany({
            where: {
                moderators: {
                    some: { user_id: req.user.userId }
                },
                owner_id: { not: req.user.userId }
            },
            select: { id: true, url: true, name: true }
        });

        res.json({
            status: 'success',
            ownedWebsites,
            moderatedWebsites
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while viewing websites.', status: 'error' });
    }
});

export default router;