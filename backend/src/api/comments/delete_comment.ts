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

    // Extract website_id from comment_section_id
    const decodedCommentSectionId = decodeURIComponent(comment_section_id);
    const website_id = decodedCommentSectionId.split('$$$<<<>>>')[0];

    // Check if the user is banned from the website
    const userBan = await prisma.websiteBan.findFirst({
        where: {
            user_id: commenter_id,
            website_id: website_id,
            OR: [
                { unban_at: null }, // User is permanently banned
                { unban_at: { gt: new Date() } }, // User is temporarily banned and the ban is still active
            ],
        },
    });

    if (userBan) {
        res.status(403).json({
            message: 'You are banned from commenting on this website. You may not delete comments at the moment. Refresh for more information.',
            status: 'error',
        });
        return;
    }

    try {
        // First, select the comment to check its nested_level
        const comment = await prisma.comment.findUnique({
            where: { id: Number(comment_id) },
            select: { nested_level: true }
        });

        if (!comment) {
            res.status(404).json({ message: 'Comment not found.', status: 'error' });
            return;
        }

        let updatedComment;
        if (comment.nested_level === 0) {
            // If nested_level is 0, directly delete the entry
            updatedComment = await prisma.comment.delete({
                where: { id: Number(comment_id) }
            });
        } else {
            // Otherwise, soft-delete as before
            updatedComment = await prisma.comment.update({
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

        res.status(200).json({ message: 'Comment deleted successfully.', status: 'success', data: updatedComment });
    } catch (error) {
        console.error('Error deleting comment:', error);
        res.status(500).json({ message: 'An error occurred while deleting the comment.', status: 'error' });
    }
});

export default router;