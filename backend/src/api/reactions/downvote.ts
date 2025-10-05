import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

// Define the shape of the request body (for type checking)
interface VoteRequest {
    commentId: number;
}

// POST /api/reactions/downvote
router.post('/', authMiddleware, async (req: Request<{}, {}, VoteRequest>, res: Response) => {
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
        },
    });

    if (!comment) {
        res.status(404).json({ message: 'Comment not found' });
        return;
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