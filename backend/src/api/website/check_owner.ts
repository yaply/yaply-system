import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client'; // adjust path as needed

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', async (req: Request, res: Response) => {
    const { userId } = req.params;
    try {
        const websites = await prisma.website.findMany({
            where: { owner_id: userId }
        });
        res.json(websites);
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
