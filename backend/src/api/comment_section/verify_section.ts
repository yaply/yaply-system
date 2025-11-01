import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = Router();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
});

// Unified GET/POST endpoint to fetch or create a comment section
router.post('/', rateLimiter, async (req: Request, res: Response) => {
    const { comment_section_id, website_id, url, title } = req.body as {
        comment_section_id: string;
        website_id: string;
        url: string;
        title: string;
    }

    if (!comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is a required argument that is missing.', status: 'error' });
        return;
    }

    if (!website_id) {
        res.status(400).json({ message: 'Website ID is a required argument that is missing.', status: 'error' });
        return;
    }

    if (!url) {
        res.status(400).json({ message: 'URL is a required argument that is missing.', status: 'error' });
        return;
    }

    // Check if the website URL is valid (basic validation)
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

    // Check if comment section exists
    let commentSection = await prisma.commentSection.findUnique({
        where: { id: comment_section_id },
    });

    // If it doesn't exist, create a new one
    if (!commentSection) {
        commentSection = await prisma.commentSection.create({
            data: {
                id: comment_section_id,
                website_id: website_id,
                title: title,
            },
        });
    }

    // Fetch the website along with its theme
    const website = await prisma.website.findUnique({
        where: { id: website_id },
        select: {
            id: true,
            theme: true,
        },
    });
    (commentSection as any).website = website;

    // Handle any BigInt fields, like created_at
    const commentSectionResponse = JSON.parse(JSON.stringify(commentSection, (key, value) =>
        typeof value === 'bigint' ? value.toString() : value
    ));

    res.json({
        message: 'Comment section fetched/created successfully',
        status: 'success',
        data: commentSectionResponse,
    });
});

export default router;