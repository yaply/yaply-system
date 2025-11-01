import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});


router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { commentIds, websiteId } = req.body;

    if (!Array.isArray(commentIds) || commentIds.length === 0 || !websiteId) {
        res.status(400).json({ message: 'Missing required arguments commentIds (array) or websiteId.', status: 'error' });
        return;
    }

    const userId = req.user?.userId;
    const now = Math.floor(Date.now() / 1000);

    const hasPermission = await prisma.website.findFirst({
        where: {
            id: websiteId,
            OR: [
                {
                    moderators: {
                        some: { user_id: userId },
                    },
                },
                {
                    admins: {
                        some: { user_id: userId },
                    },
                },
            ],
        },
    });

    if (!hasPermission) {
        res.status(403).json({ message: 'Forbidden: Not a moderator for this website', status: 'error' });
        return;
    }

    // 2. Fetch all comments to get commenter IDs
    const comments = await prisma.comment.findMany({
        where: {
            id: { in: commentIds }
        },
        select: {
            id: true,
            commenter_id: true,
            content: true,
            attachment: true,
        }
    });

    const now_as_date = new Date(); // ✅ use Date object instead of timestamp

    await prisma.moderationHistory.createMany({
        data: comments
            .filter(comment => comment.commenter_id !== null)
            .map(comment => ({
                type: 'approve',
                issued_by_id: userId!,
                website_id: websiteId,
                user_id: comment.commenter_id!, // safe now
                is_automatic: false,
                reason: `Comment Content: ${comment.content} | Attachment (if any): ${comment.attachment}`, // safer than undefined
                created_at: now_as_date // ✅ Date object
            }))
    });

    console.log("🧩 Debug: Starting APPROVE report + autoFlag update...");
    console.log("Target comment IDs:", commentIds);
    console.log("Website ID:", websiteId);
    console.log("Now:", now);

    console.log("Comment IDs:", commentIds);

    const reportApproveResult = await prisma.reports.updateMany({
        where: {
            comment_id: { in: commentIds },
            website_id: websiteId,
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: now,
            resolved_action_taken: 'approve',
            delete_at: now + 3600 * 24
        }
    });

    console.log("📝 Reports APPROVE update result:", reportApproveResult);

    const updatedApproveReports = await prisma.reports.findMany({
        where: { comment_id: { in: commentIds }, website_id: websiteId },
        select: {
            report_id: true,
            resolved: true,
            resolved_action_taken: true,
            resolved_at: true,
            delete_at: true
        }
    });
    console.log("📊 Updated APPROVE report entries:", updatedApproveReports);

    const autoFlagApproveResult = await prisma.autoFlag.updateMany({
        where: {
            comment_id: { in: commentIds },
            commentSection: { website_id: websiteId },
            resolved: false
        },
        data: {
            resolved: true,
            resolved_at: now,
            resolved_action_taken: 'approve',
            delete_at: now + 3600 * 24
        }
    });

    console.log("🧾 AutoFlag APPROVE update result:", autoFlagApproveResult);

    const updatedApproveAutoFlags = await prisma.autoFlag.findMany({
        where: {
            comment_id: { in: commentIds },
            commentSection: { website_id: websiteId }
        },
        select: {
            auto_flag_id: true,
            resolved: true,
            resolved_action_taken: true,
            resolved_at: true,
            delete_at: true
        }
    });
    console.log("📈 Updated APPROVE autoFlag entries:", updatedApproveAutoFlags);

    console.log("✅ Debug complete for APPROVE operation.");


    res.json({ message: 'Comments approved.', status: 'success' });
});

export default router;
