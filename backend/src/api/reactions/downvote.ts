import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

// Define the shape of the request body (for type checking)
interface VoteRequest {
    commentId: number;
}

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// POST /api/reactions/downvote
router.post('/', authMiddleware, authLimiter, async (req: Request<{}, {}, VoteRequest>, res: Response) => {
    const { commentId } = req.body;
    const userId = req.user?.userId;

    if (!commentId || !userId) {
        res.status(400).json({ message: 'Missing commentId or userId' });
        return;
    }

    if (Number(commentId) > 2147483647) {
        res.status(400).json({ message: 'Invalid comment ID' });
        return;
    }

    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        include: {
            upvoters: true,
            downvoters: true,
            commentSection: {  // ✅ Properly include the relation
                include: {
                    website: {
                        select: {
                            id: true,
                            moderators: { select: { user_id: true } },
                            minimum_member_age_for_upvoting_in_days: true,
                        },
                    },
                },
            },
        },
    });

    if (!comment) {
        res.status(404).json({ message: 'Comment not found' });
        return;
    }

    const website = comment.commentSection.website;
    if (!website) {
        res.status(500).json({ message: 'Website relation not found for comment' });
        return;
    }

    // ✅ Fetch the user's account creation time
    const user = await prisma.users.findUnique({
        where: { user_id: userId },
        select: { member_for: true },
    });

    if (!user) {
        res.status(404).json({ message: 'User not found' });
        return;
    }

    // ✅ Check membership age
    const requiredDays = website.minimum_member_age_for_upvoting_in_days ?? 0;

    const memberFor = (user?.member_for as Record<string, number>) || {};
    const joinedAt = memberFor[website.id];

    if (!joinedAt) {
        res.status(403).json({
            message: 'You must be a member of this website to react on comments.',
            status: 'error',
        });
        return;
    }

    const now = Math.floor(Date.now() / 1000);
    const membershipAgeInDays = (now - joinedAt) / (60 * 60 * 24);

    if (membershipAgeInDays < requiredDays) {
        res.status(403).json({
            message: `You must be a member for at least ${website.minimum_member_age_for_upvoting_in_days} days to react on comments.`,
            status: 'error',
        });
    }
       
    const hasDownvoted = comment.downvoters.some((voter) => voter.user_id === userId);
    const hasUpvoted = comment.upvoters.some((voter) => voter.user_id === userId);

    if (hasDownvoted) {
        // Remove downvote
        await prisma.comment.update({
            where: { id: commentId },
            data: {
                downvotes: { decrement: 1 },
                relevance: { increment: 1 },
                downvoters: { disconnect: { user_id: userId } },
            },
        });
        res.status(200).json({ message: 'Downvote removed' });
        return;
    }

    const updates: any = {
        downvotes: { increment: 1 },
        relevance: { decrement: 1 },
        downvoters: { connect: { user_id: userId } },
    };

    if (hasUpvoted) {
        // Switch from upvote to downvote
        updates.upvotes = { decrement: 1 };
        updates.relevance.decrement += 1;
        updates.upvoters = { disconnect: { user_id: userId } };
    }

    await prisma.comment.update({
        where: { id: commentId },
        data: updates,
    });

    res.status(200).json({ message: 'Downvote successful' });
});



export default router;