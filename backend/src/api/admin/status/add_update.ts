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

router.post('/', rateLimiter, async (req, res) => {
    const adminKey = req.cookies?.admin_key;

    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ message: 'Not authorized' });
        return;
    }

    const { status_id, message, is_resolving_issue } = req.body;

    // Validate required fields
    if (status_id === undefined || status_id === null || message === undefined || message === null || is_resolving_issue === undefined || is_resolving_issue === null) {
        res.status(400).json({ message: 'Missing required fields' });
        return;
    }

    try {
        const statusUpdate = await prisma.statusUpdates.create({
            data: {
                status_id,
                message,
                is_resolving_issue,
            },
        });

        if (is_resolving_issue) {
            await prisma.statuses.update({
                where: { id: status_id },
                data: { resolved_at: new Date() },
            });
        }

        res.status(201).json({ message: 'Status updated successfully', statusUpdate });
    } catch (error) {
        res.status(500).json({ message: 'Failed to create status update', error: error instanceof Error ? error.message : error });
    }
});

export default router;