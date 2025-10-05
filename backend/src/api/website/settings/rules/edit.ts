import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { new_rules, website_id } = req.body as {
        new_rules: string | null | undefined;
        website_id: string;
    }

    try {
        // Check if website exists
        const website = await prisma.website.findUnique({
            where: { id: website_id }
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        // Check if the requester is the owner
        // @ts-ignore
        if (website.owner_id !== req.user.userId) {
            res.status(403).json({ message: 'Forbidden: Not the website owner', status: 'error' });
            return;
        }

        // Update website rules
        await prisma.website.update({
            where: { id: website_id },
            data: {
                website_rules: new_rules || null,
            }
        });

        res.status(200).json({ status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error', status: 'error' });
    }

});

export default router;