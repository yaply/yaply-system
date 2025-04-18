import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

// Define the shape of the request body (for type checking)
interface VoteRequest {
    commentId: number;
}

// Upvote endpoint
router.post('/', authMiddleware, async (req: Request<{}, {}, VoteRequest>, res: Response) => {
    const { commentId } = req.body as VoteRequest;
    const userId = req.user?.userId;

    if (!commentId) {
        res.status(400).json({ message: 'Comment ID is a required argument that is missing.' });
        return;
    }

    // Step 1: Validate if the comment ID exists
    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        include: {
            upvoters: true,
            downvoters: true,
        },
    });

    if (!comment) {
        res.status(404).json({ message: 'Comment not found' });
        return;
    }

    if (!userId) {
        res.status(400).json({ message: 'User ID is a required argument that is missing.' });
        return;
    }

    // Step 2: Check if the user has already downvoted (to remove the opposite vote)
    const hasDownvoted = comment.downvoters.some((voter) => voter.user_id === userId);

    if (hasDownvoted) {
        // Remove downvote, update count and remove the relation
        await prisma.comment.update({
            where: { id: commentId },
            data: {
                downvotes: { decrement: 1 },
                relevance: { decrement: 1 },
                downvoters: {
                    disconnect: { user_id: userId }, // Make sure this matches your relationship setup
                },
            },
        });
    }

    // Step 3: Check if the user has already upvoted
    const hasUpvoted = comment.upvoters.some((voter) => voter.user_id === userId);

    if (hasUpvoted) {
        res.status(400).json({ message: 'User has already upvoted' });
        return;
    }

    // Step 4: Proceed with the upvote (add user to upvoters and increase the count)
    await prisma.comment.update({
        where: { id: commentId },
        data: {
            upvotes: { increment: 1 },
            relevance: { increment: 1 },
            upvoters: {
                connect: { user_id: userId }, // Make sure this matches your relationship setup
            },
        },
    });

    res.status(200).json({ message: 'Upvote successful' });
});


export default router;