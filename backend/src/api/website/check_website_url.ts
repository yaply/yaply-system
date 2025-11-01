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
    const { website_url } = req.body as {
        website_url: string;
    };

    if (!website_url) {
        res.status(400).json({ message: 'Website URL is required' });
        return;
    }

    // Check if the website URL is valid (basic validation)
    const urlPattern = new RegExp(
        '^(https?:\\/\\/)?' + // optional protocol
        '([\\da-z.-]+)\\.([a-z.]{2,6})' + // domain name and extension
        '(:\\d+)?' + // optional port
        '(\\/[-a-zA-Z0-9@:%_+.~#?&//=]*)?$' // optional path and query string
    );

    if (!urlPattern.test(website_url)) {
        res.status(400).json({
            message: 'Invalid website URL.',
            status: 'error'
        });
        return;
    }

    // Normalize the website_url to always start with https:// and end with /
    let normalizedUrl = website_url.trim();

    // Add protocol if missing
    if (!/^https?:\/\//i.test(normalizedUrl)) {
        normalizedUrl = 'https://' + normalizedUrl;
    }

    // Remove any trailing slashes, then add one
    normalizedUrl = normalizedUrl.replace(/\/+$/, '') + '/';

    // Use normalizedUrl for further checks
    const website_url_normalized = normalizedUrl;

    // Check if the website already exists
    const existingWebsiteUrl = await prisma.website.findUnique({
        where: { url: website_url_normalized }, // Change 'url' to your actual URL field name
    });

    if (existingWebsiteUrl) {
        res.status(409).json({
            message: 'Website URL already taken.',
            status: 'taken'
        });
        return;
    } else {
        res.status(200).json({
            message: 'Website URL is available.',
            status: 'available'
        });
        return;
    }
});

export default router;