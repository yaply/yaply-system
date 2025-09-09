import express from 'express';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
    try {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        // Fetch unresolved statuses (resolved_at is null)
        const unresolved = await prisma.statuses.findMany({
            where: { resolved_at: null },
            include: { updates: true },
        });

        // Fetch resolved statuses (resolved_at not null and within last month)
        const resolved = await prisma.statuses.findMany({
            where: {
                resolved_at: {
                    not: null,
                    gte: oneMonthAgo.toISOString(),
                },
            },
            include: { updates: true },
        });

        res.json({
            unresolved: unresolved,
            resolved: resolved
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

export default router;