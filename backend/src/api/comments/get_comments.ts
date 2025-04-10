import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';  // Import PrismaClient

const prisma = new PrismaClient();
const router = Router();

const enum SORT_TYPE {
    BEST = 'best',
    NEW = 'newest',
    OLD = 'oldest',
}

function isValidSortType(value: string): value is SORT_TYPE {
    return value === SORT_TYPE.BEST ||
        value === SORT_TYPE.NEW ||
        value === SORT_TYPE.OLD;
}

router.get('/', async (req: Request, res: Response) => {
    const { comment_section_id, parent_comment_id = undefined, offset = 0, sort = "best" } = req.query as unknown as {
        comment_section_id: string;
        parent_comment_id?: number | undefined;
        offset?: number;
        sort?: string;
    };

    const decoded_comment_section_id = comment_section_id ? decodeURIComponent(comment_section_id) : undefined;

    const limit: number = 50;  // Limit the number of replies per query
    const nested_level: number = 2;

    let sort_type: SORT_TYPE;
    if (isValidSortType(sort.toLowerCase())) {
        sort_type = sort.toLowerCase() as SORT_TYPE;
    } else {
        sort_type = SORT_TYPE.BEST;
    }

    if (!decoded_comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is required', status: 'error' });
        return;
    }

    let comments;

    // Helper function to check for more replies
    const getMoreRepliesInfo = async (commentId: number): Promise<{ has_more_replies: boolean, more_replies_count: number }> => {
        const replies = await prisma.comment.findMany({
            where: {
                parent_comment_id: commentId,
            },
        });

        const hasMoreReplies = replies.length > limit;
        const moreRepliesCount = replies.length - limit;

        return { has_more_replies: hasMoreReplies, more_replies_count: moreRepliesCount };
    };

    if (parent_comment_id) {
        // Fetch comments by matching the nested_level_2_comment_id field
        comments = await prisma.comment.findMany({
            where: {
                comment_section_id: decoded_comment_section_id,
                nested_level_2_comment_id: parent_comment_id.toString(),
            },
            skip: Number(offset),
            take: Number(limit),
        });
    } else {
        // Fetch top-level comments (nested level <= 2)
        comments = await prisma.comment.findMany({
            where: {
                comment_section_id: decoded_comment_section_id,
                nested_level: { lte: nested_level },
            },
            skip: Number(offset),
            take: Number(limit),
            orderBy: sort_type === SORT_TYPE.BEST
                ? { relevance: 'desc' }
                : sort_type === SORT_TYPE.NEW
                    ? { commented_time: 'desc' }
                    : { commented_time: 'asc' },
        });
    }

    // Get the total comment count for the comment section
    const comments_count = await prisma.comment.count({
        where: { comment_section_id: decoded_comment_section_id },
    });


    // This temporary sets an author ID for each of the comments
    comments.forEach(element => {
        element.commenter_id = '1234567890';  // Replace with actual author ID logic
    });

    res.json({
        message: 'Comments fetched successfully',
        status: 'success',
        data: {
            comments,          // List of comments with reply information
            comments_count,    // Total number of comments
        },
    });
});

export default router;
