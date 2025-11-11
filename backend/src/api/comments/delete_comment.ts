import { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { comment_id, comment_section_id, commenter_id } = req.body as {
        comment_id: number;
        comment_section_id: string;
        commenter_id: string;
    };

    if (!req.user) {
        res.status(400).json({ message: "You must be logged in to delete comments.", status: "error" });
        return;
    }

    const userId = req.user.userId;

    if (userId !== commenter_id && !req.user.isModerator) {
        res.status(403).json({ message: "You may only delete your own comments.", status: "error" });
        return;
    }

    if (isNaN(Number(comment_id))) {
        res.status(400).json({ message: "Comment ID is required but missing or invalid.", status: "error" });
        return;
    }

    const decodedCommentSectionId = decodeURIComponent(comment_section_id);
    const website_id = decodedCommentSectionId.split('$$$<<<>>>')[0];

    // Check if user is banned from this website (cannot delete while banned)
    const userBan = await prisma.websiteBan.findFirst({
        where: {
            user_id: userId,
            website_id: website_id,
            OR: [
                { unban_at: null },
                { unban_at: { gt: new Date() } },
            ],
        },
    });

    if (userBan) {
        res.status(403).json({
            message: "You are banned from commenting and cannot delete comments.",
            status: "error",
        });
        return;
    }

    try {
        // 1️⃣ Fetch full comment before deleting
        const comment = await prisma.comment.findUnique({
            where: { id: Number(comment_id) },
            include: { childComments: true },
        });

        if (!comment) {
            res.status(404).json({ message: "Comment not found.", status: "error" });
            return;
        }

        const isStandalone =
            !comment.parent_comment_id &&
            comment.childComments.length === 0;

        // 2️⃣ Backup comment into deletedComment table
        await prisma.deletedComment.create({
            data: {
                original_comment_id: comment.id,
                website_id,
                comment_section_id: comment.comment_section_id,
                parent_comment_id: comment.parent_comment_id,
                nested_level_2_comment_id: comment.nested_level_2_comment_id ?? "",
                nested_level: comment.nested_level,
                upvotes: comment.upvotes,
                downvotes: comment.downvotes,
                relevance: comment.relevance,
                commented_time: comment.commented_time,
                commenter_id: comment.commenter_id,
                replying_to_id: comment.replying_to_id,
                attachment: comment.attachment,
                attachment_is_spoiler: comment.attachment_is_spoiler ?? false,
                content: comment.content,
                is_edited: comment.is_edited ?? false,
                is_deleted: true,
                reply_count: comment.reply_count,
            },
        });

        // 3️⃣ Delete reports & autoFlags (not resolving or copying)
        await prisma.reports.deleteMany({ where: { comment_id: comment.id } });
        await prisma.autoFlag.deleteMany({ where: { comment_id: comment.id } });

        let deletedResult;

        if (isStandalone) {
            // 🗑 HARD DELETE
            deletedResult = await prisma.comment.delete({
                where: { id: comment.id }
            });
        } else {
            // 🫥 SOFT DELETE
            deletedResult = await prisma.comment.update({
                where: { id: comment.id },
                data: {
                    is_deleted: true,
                    content: null,
                    attachment: null,
                    is_edited: false,
                    commenter_id: null,
                },
            });
        }

        res.status(200).json({
            message: "Comment deleted successfully.",
            status: "success",
            data: deletedResult,
        });

    } catch (error) {
        console.error("Error deleting comment:", error);
        res.status(500).json({
            message: "An error occurred while deleting the comment.",
            status: "error",
        });
        return;
    }
});

export default router;
