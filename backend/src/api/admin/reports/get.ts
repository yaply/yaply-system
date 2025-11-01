import express from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

const PAGE_SIZE = 10;

// Define allowed request types
type ReportType = "all" | "tos" | "underage" | "donotagree";

// Map request types -> DB reasons
const reportReasonMap: Record<Exclude<ReportType, "all">, string> = {
    tos: "User is not following Yaply's Terms of Service or Guidelines.",
    underage: "User is under the age of 13.",
    donotagree: "I do not agree with this user.",
};

const MENTION_REGEX = /@(\w+)/g;

interface Comment {
    id: number;
    content: string | null;
    mentions?: string[];
}

export async function formatMentions(comments: Comment[]) {
    const allUsernames = new Set<string>();

    // 1. Extract all usernames
    for (const comment of comments) {
        if (!comment.content) continue; // Skip comments without content

        const matches = [...comment.content.matchAll(MENTION_REGEX)];
        matches.forEach((match) => {
            allUsernames.add(match[1]); // match[1] is the captured username
        });
    }

    // 2. Query database
    const users = await prisma.users.findMany({
        where: {
            user_name: { in: [...allUsernames] }
        },
        select: {
            user_name: true,
            user_display_name: true,
            user_id: true
        }
    });

    // Create a map for fast lookup
    const userMap = new Map<string, { displayName: string | null; id: string }>();
    users.forEach((user) => {
        userMap.set(user.user_name, { displayName: user.user_display_name, id: user.user_id });
    });

    // 3. Replace mentions in each comment
    const formattedComments = comments.map((comment) => {
        const seenMentions = new Set<string>();

        if (!comment.content) { return { ...comment, content: '', mentions: [] }; } // Handle empty content

        const updatedContent = comment.content.replace(MENTION_REGEX, (match, username) => {
            const user = userMap.get(username);
            if (user) {
                seenMentions.add(user.id);
                return `<a href="${process.env.LANDING_PAGE_URL}/user/${username}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${user.displayName}</a>`;
            }
            return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`;
        });

        return {
            ...comment,
            content: updatedContent,
            mentions: [...seenMentions]
        };
    });

    return formattedComments;
}

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req, res) => {
    const { type, page = 1 } = req.body as { type: ReportType; page?: number };
    const adminKey = req.cookies?.admin_key;

    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ error: 'Not authorized' });
        return;
    }

    const pageNumber = Math.max(Number(page), 1);

    try {
        const totalReports = await prisma.yaplyAdminReports.count();
        const totalPages = Math.ceil(totalReports / PAGE_SIZE);

        // Build where filter depending on type
        let whereClause = {};
        if (type !== "all") {
            whereClause = {
                report_reason: reportReasonMap[type],
            };
        }

        const reports = await prisma.yaplyAdminReports.findMany({
            skip: (pageNumber - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            orderBy: { created_at: 'desc' },
            where: whereClause,
            select: {
                report_id: true,
                report_reason: true,
                details: true,
                created_at: true,
                resolved_at: true,
                resolved: true,
                delete_at: true,
                resolved_action_taken: true,
                user_id: true,
                comment_id: true,
                comment_section_id: true,
                website_id: true,
                reported_by_id: true,
                reported_by: {
                    select: {
                        user_name: true,
                        user_display_name: true,
                        user_id: true,
                    }
                },
                comment: {
                    select: {
                        id: true,
                        content: true,
                        attachment: true,
                        commented_time: true,
                        attachment_is_spoiler: true,
                        replying_to: {
                            select: {
                                user_display_name: true,
                                user_name: true,
                                user_id: true,
                            }
                        },
                        commenter: {
                            select: {
                                user_name: true,
                                user_display_name: true,
                                user_id: true,
                                user_pfp: true,
                            }
                        }
                    }
                },
            }
        });

        // build a list of comments to format mentions from
        // take all comments from reports
        // format them via the function
        // then reassign them back to the reports
        const commentsToFormat: Comment[] = reports
            .filter(report => report.comment && report.comment.content)
            .map(report => ({ id: report.comment!.id, content: report.comment!.content }));
        const formattedComments = await formatMentions(commentsToFormat);
        const formattedCommentsMap = new Map<number, Comment>();
        formattedComments.forEach(comment => {
            formattedCommentsMap.set(comment.id, comment);
        });
        reports.forEach(report => {
            if (report.comment && formattedCommentsMap.has(report.comment.id)) {
                report.comment = {
                    ...report.comment,
                    content: formattedCommentsMap.get(report.comment.id)!.content
                };
            }
        });

        res.json(JSON.parse(JSON.stringify({
            reports: reports,
            totalPages,
            currentPage: pageNumber,
        }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;