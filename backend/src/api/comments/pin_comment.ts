import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { comment_id, comment_section_id, commenter_id } = req.body as {
        comment_id: number;
        comment_section_id: string;
        commenter_id: string;
    };

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to pin comments.', status: 'error' });
        return;
    }

    if (!req.user.isModerator) {
        res.status(400).json({ message: 'You may not pin messages unless you are a moderator.', status: 'error' });
        return;
    }

    if (isNaN(Number(comment_id))) {
        res.status(400).json({ message: 'Comment ID is required, but is missing or with incorrect content', status: 'error' });
        return;
    }

    try {
        const updatedCommentSection = await prisma.commentSection.update({
            where: { id: comment_section_id },
            data: {
                pinned_comment_id: comment_id === -1 ? null : Number(comment_id),
            },
        });

        res.status(200).json({
            message: 'Comment pinned successfully.',
            status: 'success',
        });
    } catch (error) {
        console.error('Error pinning comment:', error);
        res.status(500).json({ message: 'An error occurred while pinning the comment.', status: 'error' });
    }
});

export default router;