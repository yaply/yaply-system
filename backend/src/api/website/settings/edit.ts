import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { minimum_account_age_in_days, website_id } = req.body as {
        minimum_account_age_in_days: number;
        website_id: string;
    };

    // Validate input
    if (
        typeof minimum_account_age_in_days !== 'number' ||
        !website_id ||
        typeof website_id !== 'string'
    ) {
        res.status(400).json({
            message: 'Invalid input: minimum_account_age_in_days must be a number and website_id must be provided.',
            status: 'error',
        });
        return;
    }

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
            res.status(404).json({
                message: 'Website not found.',
                status: 'error',
            });
            return;
        }

        const requesterId = req.user?.userId;
        const isOwner = website.owner_id === requesterId;
        const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

        if (!isOwner && !isAdmin) {
            res.status(403).json({
                message: 'You do not have permission to update this setting.',
                status: 'error',
            });
            return;
        }

        // Update setting
        await prisma.website.update({
            where: { id: website_id },
            data: { minimum_account_age_in_days },
        });

        res.json({
            message: 'Minimum account age updated successfully.',
            status: 'success',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Internal server error.',
            status: 'error',
        });
    }
});

export default router;
