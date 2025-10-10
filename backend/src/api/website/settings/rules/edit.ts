import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { new_rules, website_id } = req.body as {
        new_rules: string | null | undefined;
        website_id: string;
    };

    try {
        // Fetch website with owner and admins
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            select: {
                owner_id: true,
                admins: { select: { user_id: true } },
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        const requesterId = req.user?.userId;
        const isOwner = website.owner_id === requesterId;
        const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

        if (!isOwner && !isAdmin) {
            res.status(403).json({ message: 'Forbidden: You do not have permission to edit rules', status: 'error' });
            return;
        }

        // Update website rules
        await prisma.website.update({
            where: { id: website_id },
            data: {
                website_rules: new_rules || null,
            },
        });

        res.status(200).json({ status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error', status: 'error' });
    }
});

export default router;
