import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Endpoint to warn a user for a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, warned_user_id, warn_reason, delete_comment, comment_id } = req.body as {
        website_id: string;
        warned_user_id: string;
        warn_reason?: string;
        delete_comment?: boolean;
        comment_id: string;
    };

    if (website_id === undefined || warned_user_id === undefined || delete_comment === undefined || comment_id === undefined) {
        res.status(400).json({ message: 'Missing required fields.', status: 'error' });
        return;
    }

    try {
        // Check if the website exists and if the user is a moderator
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            include: { moderators: true },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const isModerator = website.moderators.some(moderator => moderator.user_id === req.user?.userId);

        if (!isModerator) {
            res.status(403).json({ message: 'You do not have permission to warn users on this website.', status: 'error' });
            return;
        }

        if (isModerator && website.moderators.some(moderator => moderator.user_id === warned_user_id)) {
            res.status(403).json({ message: 'You may not warn other moderators.', status: 'error' });
            return;
        }

        const comment = await prisma.comment.findUnique({
            where: {
                id: Number(comment_id),
            },
            select: {
                content: true,
                attachment: true,
            },
        });

        let reason = warn_reason || 'No reason provided';
        reason += ` | Comment Content: ${comment?.content || 'No content'} | Attachment (if any): ${comment?.attachment || 'No attachment'}`;

        // Create a new warn entry
        const warnData = {
            website_id: website_id,
            user_id: warned_user_id,
            type: "warning",
            issued_by_id: req.user?.userId,
            is_automatic: false,
            reason: reason,
            created_at: new Date(),
        };

        await prisma.moderationHistory.create({
            data: warnData,
        });

        if (delete_comment === true) {
            if (!comment) {
                res.status(404).json({ message: 'Comment not found.', status: 'error' });
                return;
            }

            await prisma.comment.update({
                where: { id: Number(comment_id) },
                data: {
                    is_deleted: true,
                    content: null,
                    attachment: null,
                    is_edited: false,
                    commenter_id: null,
                },
            });
        }

        res.status(200).json({ message: 'User has been warned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;