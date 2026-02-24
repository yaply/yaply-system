import express from 'express';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: "Too many requests, please try again later.",
});

router.get('/', rateLimiter, async (req, res) => {
    try {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        // Unresolved: newest created first
        const unresolved = await prisma.statuses.findMany({
            where: { resolved_at: null },
            include: {
                updates: {
                    orderBy: { posted_at: 'asc' },
                },
            },
            orderBy: { created_at: 'desc' }, // newest statuses first
        });

        // Resolved within last month: newest resolved first
        const resolved = await prisma.statuses.findMany({
            where: {
                resolved_at: {
                    not: null,
                    gte: oneMonthAgo, // pass a Date object
                },
            },
            include: {
                updates: {
                    orderBy: { posted_at: 'asc' },
                },
            },
            orderBy: { resolved_at: 'desc' }, //newest resolved first
        });

        res.json({ unresolved, resolved });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'An error occurred while processing your request.' });
    }
});

export default router;
