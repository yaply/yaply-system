import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

// Endpoint to create a website
router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { website_id, owner, url } = req.body as {
        website_id: string;
        owner: string;
        url: string;
    };

    if (req.user?.userId !== owner) {
        res.status(403).json({
            message: 'You are not authorized to create a website for this user.',
            status: 'error'
        });
        return;
    }

    if (!website_id) {
        res.status(400).json({ message: 'Website ID is required' });
        return;
    }

    if (!owner) {
        res.status(400).json({ message: 'Owner ID is required' });
        return;
    }

    if (!url) {
        res.status(400).json({ message: 'Website URL is required' });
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

    const idPattern = /^[a-zA-Z0-9_]{3,32}$/;
    if (!idPattern.test(website_id)) {
        res.status(400).json({
            message: 'Website ID must contain only alphanumeric characters and underscores, with a length between 3 and 32 characters.',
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
            where: { url: url },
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
                owner_id: owner,
                url: url,
            },
        });

        // Add the owner as a moderator
        await prisma.website.update({
            where: { id: newWebsite.id },
            data: {
                moderators: {
                    connect: { user_id: owner },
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
            message: 'Internal server error',
            status: 'error'
        });
        return;
    }
});

export default router;