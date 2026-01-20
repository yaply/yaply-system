import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import authMiddleware from "../../../middleware/authMiddleware";

const prisma = new PrismaClient();
const router = Router();

type FormattedComment = {
    id: number;
    content: string | null;
    attachment: string | null;
    attachment_is_spoiler: boolean;
    timestamp: number;
    isHighlighted?: boolean;
    author: {
        user_id: string;
        user_name: string;
        user_pfp?: string | null;
        user_display_name?: string | null;
    } | null;
    replying_to: {
        user_id: string;
        user_name: string;
        user_pfp?: string | null;
        user_display_name?: string | null;
    } | null;
    parent_comment_id?: number | null;
    nested_level?: number | null;
    nested_level_2_comment_id?: number | null;
    children: FormattedComment[];
};

const formatComment = (comment: any, isHighlighted = false): FormattedComment => ({
    id: comment.id,
    content: comment.content,
    attachment: comment.attachment,
    attachment_is_spoiler: comment.attachment_is_spoiler,
    timestamp: Math.floor(new Date(comment.commented_time).getTime() / 1000),
    isHighlighted,
    author: comment.commenter
        ? {
            user_id: comment.commenter.user_id,
            user_name: comment.commenter.user_name,
            user_pfp: comment.commenter.user_pfp,
            user_display_name: comment.commenter.user_display_name,
        }
        : null,
    replying_to: comment.replying_to
        ? {
            user_id: comment.replying_to.user_id,
            user_name: comment.replying_to.user_name,
            user_pfp: comment.replying_to.user_pfp,
            user_display_name: comment.replying_to.user_display_name,
        }
        : null,
    parent_comment_id: comment.parent_comment_id,
    nested_level: comment.nested_level,
    nested_level_2_comment_id: comment.nested_level_2_comment_id,
    children: [],
});

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post("/", authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { comment_id } = req.body;

    try {
        // Fetch the target comment
        const target = await prisma.comment.findUnique({
            where: { id: comment_id },
            include: { commenter: true, replying_to: true },
        });

        if (!target) {
            res.status(404).json({ status: "error", message: "Comment not found." });
            return;
        }

        let allComments: any[] = [];

        // Handle based on nested level
        if (target.nested_level >= 3 && target.nested_level_2_comment_id) {
            // For deep threads (level 3+), fetch entire thread using nested_level_2_comment_id

            const threadComments = await prisma.comment.findMany({
                where: {
                    OR: [
                        { id: Number(target.nested_level_2_comment_id) },
                        { nested_level_2_comment_id: target.nested_level_2_comment_id },
                    ],
                },
                orderBy: { commented_time: "asc" },
                include: { commenter: true, replying_to: true },
            });

            // Also need to fetch ancestors up to level 2
            const level2Comment = await prisma.comment.findUnique({
                where: { id: Number(target.nested_level_2_comment_id) },
                include: { commenter: true, replying_to: true },
            });

            if (level2Comment) {
                const ancestors: any[] = [];
                let currentId = level2Comment.parent_comment_id;

                while (currentId) {
                    const parent = await prisma.comment.findUnique({
                        where: { id: currentId },
                        include: { commenter: true, replying_to: true },
                    });

                    if (!parent) break;
                    ancestors.unshift(parent);
                    currentId = parent.parent_comment_id;
                }

                allComments = [...ancestors, ...threadComments];
            } else {
                allComments = threadComments;
            }
        } else {
            // For shallow comments (level 0-2), walk up parent chain
            const ancestors: any[] = [];
            let currentId = target.parent_comment_id;

            while (currentId) {
                const parent = await prisma.comment.findUnique({
                    where: { id: currentId },
                    include: { commenter: true, replying_to: true },
                });

                if (!parent) break;
                ancestors.unshift(parent);
                currentId = parent.parent_comment_id;
            }

            // Fetch siblings at same level
            const siblings = await prisma.comment.findMany({
                where: {
                    parent_comment_id: target.parent_comment_id,
                    id: { not: target.id },
                },
                orderBy: { commented_time: "asc" },
                include: { commenter: true, replying_to: true },
                take: 3,
            });

            // Fetch all direct children
            const children = await prisma.comment.findMany({
                where: { parent_comment_id: target.id },
                orderBy: { commented_time: "asc" },
                include: { commenter: true, replying_to: true },
            });

            allComments = [...ancestors, target, ...siblings, ...children];
        }

        // Format all comments
        const formatted = allComments.map((c) =>
            formatComment(c, c.id === comment_id)
        );

        // Build parent-child tree
        const commentMap = new Map<number, FormattedComment>();
        formatted.forEach((c) => commentMap.set(c.id, c));

        const roots: FormattedComment[] = [];

        for (const c of formatted) {
            if (c.parent_comment_id && commentMap.has(c.parent_comment_id)) {
                commentMap.get(c.parent_comment_id)!.children.push(c);
            } else {
                roots.push(c);
            }
        }

        res.json({
            status: "success",
            data: roots,
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "An error occurred while processing your request.",
            error: (error as Error).message,
        });
    }
});

export default router;