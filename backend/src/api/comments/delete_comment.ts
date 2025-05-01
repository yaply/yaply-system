import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { comment_id, comment_section_id, commenter_id } = req.body as {
        comment_id: number;
        comment_section_id: string;
        commenter_id: string;
    };

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to delete comments.', status: 'error' });
        return;
    }

    if ((req.user.userId !== commenter_id) && !req.user.isModerator) {
        res.status(400).json({ message: 'You may only delete your own messages.', status: 'error' });
        return;
    }

    if (isNaN(Number(comment_id))) {
        res.status(400).json({ message: 'Comment ID is required, but is missing or with incorrect content', status: 'error' });
        return;
    }

    try {
        const updatedComment = await prisma.comment.update({
            where: { id: Number(comment_id) },
            data: {
                is_deleted: true,
                content: null,
                attachment: null,
                is_edited: false,
                commenter_id: null,
            },
        });

        res.status(200).json({ message: 'Comment deleted successfully.', status: 'success', data: updatedComment });
    } catch (error) {
        console.error('Error deleting comment:', error);
        res.status(500).json({ message: 'An error occurred while deleting the comment.', status: 'error' });
    }
});

export default router;