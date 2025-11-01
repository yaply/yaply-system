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

    console.log("Admin Key:", adminKey); // Debugging line
    console.log("Expected Key:", process.env.ADMIN_KEY); // Debugging line
    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ message: 'Not authorized' });
        return;
    }
    const { title, initial_message, type, affects } = req.body;

    // Validate required fields
    if (!title || !initial_message || !type || !affects) {
        res.status(400).json({ message: 'Missing required fields' });
        return;
    }

    if (!['degraded', 'partial', 'major', 'critical'].includes(type)) {
        res.status(400).json({ message: 'Invalid type value' });
        return;
    }

    if (!['comment_interface', 'dashboard', 'cdn_and_assets', 'email_system', 'api', 'misc'].includes(affects)) {
        res.status(400).json({ message: 'Invalid affects value' });
        return;
    }

    try {
        const status = await prisma.statuses.create({
            data: {
                title,
                initial_message,
                type,
                affects,
            },
        });
        res.status(201).json({ message: 'Status created successfully', status });
    } catch (error) {
        res.status(500).json({ message: 'Failed to create status', error: error instanceof Error ? error.message : error });
    }
});

export default router;