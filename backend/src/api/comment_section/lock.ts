import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Unified GET/POST endpoint to fetch or create a comment section
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { comment_section_id, user_id } = req.body as {
        comment_section_id: string;
        user_id: string;
    }

    if (!comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is a required argument that is missing.', status: 'error' });
        return;
    }

    if (!user_id) {
        res.status(400).json({ message: 'User ID is a required argument that is missing.', status: 'error' })
        return;
    }

    if (user_id !== req.user?.userId) {
        res.status(400).json({ message: 'You may not perform this action on behalf of another user.', status: 'error' })
        return;
    }

    if (!req.user.isModerator) {
        res.status(400).json({ message: 'You must be a Moderator to perform this action.', status: 'error' })
        return;
    }

    try {
        const commentSection = await prisma.commentSection.findUnique({
            where: { id: comment_section_id },
        });

        if (!commentSection) {
            res.status(404).json({ message: 'Comment section not found.', status: 'error' });
            return;
        }

        const updatedCommentSection = await prisma.commentSection.update({
            where: { id: comment_section_id },
            data: { is_locked: !commentSection.is_locked },
        });

        res.json({
            message: `Comment section ${updatedCommentSection.is_locked ? 'locked' : 'unlocked'} successfully.`,
            status: 'success',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while updating the comment section.', status: 'error' });
    }
});

export default router;