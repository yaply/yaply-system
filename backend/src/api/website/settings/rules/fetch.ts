import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { website_id } = req.body as {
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

        res.status(200).json({
            status: 'success',
            website_rules: website.website_rules || null
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error', status: 'error' });
    }

});

export default router;