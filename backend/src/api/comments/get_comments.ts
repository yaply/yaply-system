import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';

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
    const { comment_section_id, offset = 0, parent_comment_id = undefined, sort = "best" } = req.query as unknown as {
        comment_section_id: string;
        offset?: number;
        parent_comment_id?: number | undefined;
        sort?: string;
    };

    // These values are hardcoded, but this can be changed in the future, e.g. through
    // dashboard settings.
    const limit: number = 50;
    const nested_level: number = 2;

    // Attempt to convert "sort" to SORT_TYPE enum
    let sort_type: SORT_TYPE;
    if (isValidSortType(sort.toLowerCase())) {
        sort_type = sort.toLowerCase() as SORT_TYPE;
    } else {
        sort_type = SORT_TYPE.BEST;
    }

    if (!comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is required', status: 'error' });
        return;
    }

    let comments;

    // If parent_comment_id is provided, we want to fetch nested comments as well
    if (parent_comment_id) {
        comments = await prisma.comment.findMany({
            where: {
                comment_section_id,
                parent_comment_id: parent_comment_id, // Get direct replies
            },
            skip: Number(offset),
            take: Number(limit),
        });

        // If there are no direct replies, we can go deeper and find comments in nested threads
        if (comments.length === 0) {
            // Fetch deeper nested comments recursively, by checking parent_comment_id within a deeper chain
            comments = await prisma.comment.findMany({
                where: {
                    comment_section_id,
                    parentComment: { parentComment: { parentComment: { parentComment: { id: parent_comment_id } } } }, // Nested condition
                },
                skip: Number(offset),
                take: Number(limit),
            });
        }
    } else {
        // If no parent_comment_id, we need to fetch top-level comments (nested level 1 or 2)
        comments = await prisma.comment.findMany({
            where: {
                comment_section_id,
                nested_level: { lte: nested_level }, // Fetch comments with nested_level 2 or less
            },
            skip: Number(offset),
            take: Number(limit),
            orderBy: sort_type === SORT_TYPE.BEST
                ? { upvotes: 'desc' } // Sort by upvotes for BEST
                : sort_type === SORT_TYPE.NEW
                    ? { commented_time: 'desc' } // Sort by commented_time for NEWEST
                    : { commented_time: 'asc' }, // Sort by commented_time for OLDEST
        });
    }

    // Get the total comment count for the given comment section
    const comments_count = await prisma.comment.count({
        where: { comment_section_id },
    });

    res.json({
        message: 'Comments fetched successfully',
        status: 'success',
        data: {
            comments,          // List of comments
            comments_count,    // Total number of comments
        },
    });
});

export default router;
