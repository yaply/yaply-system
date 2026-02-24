import { Router, Request, Response } from 'express';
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

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { commentId, userId, websiteId } = req.body;

    // Check website exists
    const website = await prisma.website.findUnique({
        where: { id: websiteId },
        include: { moderators: { select: { user_id: true } }, admins: { select: { user_id: true } } }
    });
    if (!website) {
        res.status(404).json({ message: "Website not found", status: 'error' });
        return;
    }

    // Check user is moderator
    const isMod = website.moderators.some((mod) => mod.user_id === req.user?.userId);
    if (!isMod) {
        res.status(403).json({ message: "Not a moderator", status: 'error' });
        return;
    }

    // Get the reference comment
    const refComment = await prisma.comment.findUnique({
        where: { id: Number(commentId) },
        select: { commented_time: true, commenter_id: true, comment_section_id: true }
    });
    if (!refComment) {
        res.status(404).json({ message: "Comment not found", status: 'error' });
        return;
    }

    // Fetch 5 before and 5 after for this user, not deleted
    const commentsBefore = await prisma.comment.findMany({
        where: {
            commenter_id: userId,
            comment_section_id: refComment.comment_section_id,
            commented_time: { lt: refComment.commented_time },
            is_deleted: false
        },
        orderBy: { commented_time: "desc" },
        take: 5,
        include: {
            commentSection: { select: { id: true, title: true } },
            replying_to: { select: { user_name: true, user_id: true, user_display_name: true } },
            reports: true,
            auto_flags: true
        }
    });

    const commentsAfter = await prisma.comment.findMany({
        where: {
            commenter_id: userId,
            comment_section_id: refComment.comment_section_id,
            commented_time: { gt: refComment.commented_time },
            is_deleted: false
        },
        orderBy: { commented_time: "asc" },
        take: 5,
        include: {
            commentSection: { select: { id: true, title: true } },
            replying_to: { select: { user_name: true, user_id: true, user_display_name: true } },
            reports: true,
            auto_flags: true
        }
    });

    // Combine and sort chronologically
    const result = [
        ...commentsBefore.reverse(),
        ...commentsAfter
    ];

    res.json(JSON.parse(JSON.stringify({
        result
    }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
});

export default router;
