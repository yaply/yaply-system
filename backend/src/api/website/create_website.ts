import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Endpoint to create a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, url, name } = req.body as {
        website_id: string;
        url: string;
        name: string;
    };

    if (!website_id) {
        res.status(400).json({ message: 'Website ID is required' });
        return;
    }

    if (!url) {
        res.status(400).json({ message: 'Website URL is required' });
        return;
    }

    if (!name) {
        res.status(400).json({ message: 'Website Name is required' });
        return;
    }

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to create a website.', status: 'error' });
        return;
    }

    // verify fields
    const urlPattern = new RegExp(
        '^(https?:\\/\\/)?' + // optional protocol
        '([\\da-z.-]+)\\.([a-z.]{2,6})' + // domain name and extension
        '(:\\d+)?' + // optional port
        '(\\/[-a-zA-Z0-9@:%_+.~#?&//=]*)?$' // optional path and query string
    );

    if (!urlPattern.test(url)) {
        res.status(400).json({
            message: 'Invalid website URL.',
            status: 'error'
        });
        return;
    }

    // Normalize the website_url to always start with https:// and end with /
    let normalizedUrl = url.trim();

    // Add protocol if missing
    if (!/^https?:\/\//i.test(normalizedUrl)) {
        normalizedUrl = 'https://' + normalizedUrl;
    }

    // Remove any trailing slashes, then add one
    normalizedUrl = normalizedUrl.replace(/\/+$/, '') + '/';

    // Use normalizedUrl for further checks
    const website_url_normalized = normalizedUrl;

    const idPattern = /^[a-zA-Z0-9]{3,32}$/;
    if (!idPattern.test(website_id)) {
        res.status(400).json({
            message: 'Website ID must contain only alphanumeric characters, with a length between 3 and 60 characters.',
            status: 'invalid_format',
        });
        return;
    }

    const namePattern = /^[A-Za-z0-9 ]{3,60}$/.test(name.trim());
    if (!namePattern) {
        res.status(400).json({
            message: 'Website name must be 3-60 characters, letters, numbers, and spaces only.',
            status: 'invalid_format',
        });
        return;
    }

    try {
        // Check if the website already exists
        const existingWebsiteId = await prisma.website.findUnique({
            where: { id: website_id },
        });

        if (existingWebsiteId) {
            res.status(400).json({
                message: 'Website ID already taken.',
                status: 'error'
            });
            return;
        }

        const existingWebsiteUrl = await prisma.website.findUnique({
            where: { url: website_url_normalized },
        });

        if (existingWebsiteUrl) {
            res.status(400).json({
                message: 'Website already exists.',
                status: 'error'
            });
            return;
        }

        // Create the website if it doesn't exist
        const newWebsite = await prisma.website.create({
            data: {
                id: website_id,
                owner_id: req.user.userId,
                url: website_url_normalized,
                name: name,
            },
        });

        // Add the owner as a moderator
        await prisma.website.update({
            where: { id: newWebsite.id },
            data: {
                moderators: {
                    connect: { user_id: req.user.userId },
                },
            },
        });

        res.status(201).json({
            message: 'Website created successfully',
            status: 'success',
            data: newWebsite,
        });
        return;

    } catch (error) {
        console.error('Error creating website:', error);
        res.status(500).json({
            message: 'An error occurred while processing your request.',
            status: 'error'
        });
        return;
    }
});

export default router;