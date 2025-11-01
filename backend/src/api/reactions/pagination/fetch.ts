import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

interface FetchRequest {
    page: number;
    comment_id: number;
    type: 'upvote' | 'downvote';
}

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request<{}, {}, FetchRequest>, res: Response) => {
    try {
        const { page, comment_id, type } = req.body;

        if (!page || !comment_id || !['upvote', 'downvote'].includes(type)) {
            res.status(400).json({ message: 'Invalid request parameters.', status: 'error' });
            return;
        }

        const take = 20;
        const skip = (page - 1) * take;

        // Decide which relation to fetch
        const relation = type === 'upvote' ? 'upvoters' : 'downvoters';

        // Fetch the specific voters
        const comment = await prisma.comment.findUnique({
            where: { id: comment_id },
            include: {
                [relation]: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                    skip,
                    take,
                },
            },
        });

        if (!comment) {
            res.status(404).json({ message: 'Comment not found.', status: 'error' });
            return;
        }

        const voters = comment[relation];

        // Return paginated data
        res.status(200).json({
            message: 'Success',
            status: 'success',
            data: voters,
            pagination: {
                page,
                per_page: take,
                has_more: voters.length === take,
            },
        });

    } catch (error: any) {
        console.error('Error fetching votes:', error);
        res.status(500).json({ message: 'Internal server error.', status: 'error' });
    }
});

export default router;
