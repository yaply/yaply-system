import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = Router();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
});


// Endpoint to check if a website ID is taken
router.post('/', rateLimiter, async (req: Request, res: Response) => {
    const { website_id } = req.body as {
        website_id: string;
    };

    if (!website_id) {
        res.status(400).json({ message: 'Website ID is required' });
        return;
    }

    // Check if the website already exists
    const existingWebsiteId = await prisma.website.findUnique({
        where: { id: website_id },
    });

    // Verify ID
    const idPattern = /^[a-zA-Z0-9_]{3,32}$/;
    if (!idPattern.test(website_id)) {
        res.status(400).json({
            message: 'Website ID must contain only alphanumeric characters and underscores, with a length between 3 and 32 characters.',
            status: 'invalid_format',
        });
        return;
    }

    if (existingWebsiteId) {
        res.status(409).json({
            message: 'Website ID already taken.',
            status: 'taken'
        });
        return;
    } else {
        res.status(200).json({
            message: 'Website ID is available.',
            status: 'available'
        });
        return;
    }
});

export default router;