import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: "Too many requests, please try again later.",
});

router.get('/', rateLimiter, async (req: Request, res: Response) => {
    const { userId } = req.params;
    try {
        const websites = await prisma.website.findMany({
            where: { owner_id: userId }
        });
        res.json(websites);
    } catch (error) {
        res.status(500).json({ error: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
