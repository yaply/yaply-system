import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

type CommentType = "all" | "regular" | "flagged" | "reported";
type SortType = "newest" | "oldest" | "relevant";
type StatusType = "all" | "pending" | "approved" | "deleted";

const PAGE_SIZE = 10;

const MENTION_REGEX = /@(\w+)/g;

interface Comment {
    id: number;
    content: string | null;
    mentions?: string[];
}

function translateFiltersForDeleted(filters: any) {
    const newFilters: any = {};

    // Website
    if (filters.commentSection?.website_id) {
        newFilters.website_id = filters.commentSection.website_id;
    }

    // Content / ID / attachment
    if (filters.content) newFilters.content = filters.content;
    if (filters.id) newFilters.id = filters.id;
    if (filters.attachment !== undefined) newFilters.attachment = filters.attachment;

    // Commenter
    if (filters.commenter) newFilters.commenter = filters.commenter;

    // OR conditions (reports / auto_flags)
    if (filters.OR) {
        newFilters.OR = filters.OR.map((cond: any) => {
            const newCond: any = {};
            if (cond.reports) newCond.deletedCommentReport = cond.reports;
            if (cond.auto_flags) newCond.deletedCommentAutoFlag = cond.auto_flags;
            return newCond;
        });
    }

    return newFilters;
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


function parseSearch(search: string) {
    // Very basic parser, expand as needed
    const filters: any = {};
    if (!search) return filters;
    const regex = /(\w+):([^\s]+)/g;
    let match;
    while ((match = regex.exec(search))) {
        filters[match[1]] = match[2];
    }
    return filters;
}

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { websiteId, type, sort, search, status, page = 1 } = req.body;
    const userId = req.user?.userId;

    // 1. Check website exists and user is moderator
    const website = await prisma.website.findUnique({
        where: { id: websiteId },
        include: { moderators: { select: { user_id: true } }, admins: { select: { user_id: true } } },
    });
    if (!website) {
        res.status(404).json({ error: "Website not found" });
        return;
    }
    if (!website.moderators.some((m) => m.user_id === userId) && !website.admins.some((m) => m.user_id === userId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
    }

    // 3. Sorting
    let orderBy: any = {};
    if (sort === "recent") orderBy = { commented_time: "desc" };
    else if (sort === "oldest") orderBy = { commented_time: "asc" };
    else if (sort === "relevant") orderBy = { relevance: "desc" };

    // 2. Build filters
    const filters: any = {
        commentSection: { website_id: websiteId },
        is_deleted: false,
    };

    let orConditions = [];

    // Type filter
    if (type === "flagged") {
        orConditions.push(
            { auto_flags: { some: {} } },
            { reports: { some: {} } }
        );
    } else if (type === "reported") {
        filters.reports = { some: {} };
    } else if (type === "regular") {
        filters.auto_flags = { none: {} };
        filters.reports = { none: {} };
    }

    console.log("🔍 Debug: Fetching all reports and autoFlags for filtering...");
    const allReports = await prisma.reports.findMany({
        where: { commentSection: { website_id: websiteId } },
        select: {
            report_id: true,
            comment_id: true,
            resolved: true,
            resolved_action_taken: true,
            resolved_at: true,
            delete_at: true
        }
    });
    console.log("📋 All reports:", allReports);

    const allAutoFlags = await prisma.autoFlag.findMany({
        where: { commentSection: { website_id: websiteId } },
        select: {
            auto_flag_id: true,
            comment_id: true,
            resolved: true,
            resolved_action_taken: true,
            resolved_at: true,
            delete_at: true
        }
    });
    console.log("📋 All autoFlags:", allAutoFlags);

    // Search filter
    const searchFilters = parseSearch(search);
    if (searchFilters.username)
        filters.commenter = { user_name: searchFilters.username };
    if (searchFilters.displayname)
        filters.commenter = { user_display_name: searchFilters.displayname };
    if (searchFilters.content)
        filters.content = { contains: searchFilters.content };
    if (searchFilters.hasattachment !== undefined)
        filters.attachment = searchFilters.hasattachment === "true" ? { not: null } : null;
    if (searchFilters.link) {
        try {
            const url = new URL(searchFilters.link);
            const highlightParam = url.searchParams.get("highlight") || url.searchParams.get("yaply_highlight");

            if (highlightParam !== null) {
                const highlightId = parseInt(highlightParam, 10);
                if (!isNaN(highlightId)) {
                    filters.id = highlightId; // ✅ highlightId is a number
                }
            }
        } catch (e) {
            console.error("Invalid link provided in searchFilters.link:", e);
        }
    }

    console.log("STATUS:", status);
    // Status filter
    if (status !== "all") {
        if (status === "pending") {
            orConditions.push(
                { reports: { some: { resolved_at: null } } },
                { auto_flags: { some: { resolved: false } } }
            );
        } else if (status === "approved") {
            orConditions.push(
                {
                    reports: {
                        some: {
                            resolved_action_taken: 'approve',
                        }
                    }
                },
                {
                    auto_flags: {
                        some: {
                            resolved_action_taken: 'approve',
                        }
                    }
                }
            );
        } else if (status === "deleted") {
            console.log("Status is deleted.");
            filters.is_deleted = undefined;
            // Finally attach OR if needed
            if (orConditions.length > 0) {
                filters.OR = orConditions;
            }

            const deletedFilters = translateFiltersForDeleted(filters);
            const deletedComments = await prisma.deletedComment.findMany({
                where: deletedFilters,
                orderBy,
                skip: (page - 1) * PAGE_SIZE,
                take: PAGE_SIZE,
                include: {
                    commenter: { select: { user_name: true, user_display_name: true, user_id: true } },
                    replying_to: { select: { user_name: true, user_display_name: true, user_id: true } },
                    website: true,
                    auto_flags: true,  // NOT deletedCommentAutoFlag
                    reports: true,     // NOT deletedCommentReport
                }
            });

            const totalDeleted = await prisma.deletedComment.count({ where: { website_id: websiteId } });

            // Format mentions or any special content
            const formattedComments = await formatMentions(
                deletedComments.map(dc => ({
                    id: dc.id,
                    content: dc.content,
                    mentions: [],
                }))
            );

            // Merge formatted content and include all related info
            const mergedComments = deletedComments.map(dc => {
                const formatted = formattedComments.find(fc => fc.id === dc.id);
                return {
                    ...dc,
                    content: formatted ? formatted.content : dc.content,
                    auto_flags: dc.auto_flags || [],   // matches include
                    reports: dc.reports || [],         // matches include
                    commenter: dc.commenter || null,
                    replying_to: dc.replying_to || null,
                };
            });


            res.json({
                results: mergedComments,
                total: totalDeleted,
                typeCounts: {}, // you can compute this if needed
            });
            return;
        }
    }

    // Finally attach OR if needed
    if (orConditions.length > 0) {
        filters.OR = orConditions;
    }

    // 4. Query comments
    const [results, total] = await Promise.all([
        prisma.comment.findMany({
            where: filters,
            orderBy,
            skip: (page - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            include: {
                commenter: { select: { user_name: true, user_display_name: true, user_id: true } },
                reports: {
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
                        }
                    }
                },
                auto_flags: true,
            },
        }),
        prisma.comment.count({ where: filters }),
    ]);

    // 5. Counts for all statuses/types if needed
    let statusCounts = {};
    let typeCounts = {};
    if (status === "all" || status === "flagged" || status === "reported") {
        statusCounts = {
            all: total,
            pending: await prisma.comment.count({
                where: {
                    ...filters,
                    OR: [
                        { reports: { some: { resolved: false, delete_at: null } } },
                        { auto_flags: { some: { resolved: false, delete_at: null } } }
                    ]
                }
            }),
            approved: await prisma.comment.count({
                where: {
                    ...filters,
                    OR: [
                        { reports: { some: { resolved_action_taken: 'approve' } } },
                        { auto_flags: { some: { resolved_action_taken: 'approve' } } }
                    ]
                }
            }),
            deleted: await prisma.deletedComment.count({
                where: { website_id: websiteId },
            }),
        };
    }
    if (type === "all" && status === "all") {
        typeCounts = {
            flagged: await prisma.comment.count({
                where: { ...filters, auto_flags: { some: {} } },
            }),
            reported: await prisma.comment.count({
                where: { ...filters, reports: { some: {} } },
            }),
        };
    }


    // Format mentions

    const formattedComments = await formatMentions(results.map(result => {
        return {
            id: result.id,
            content: result.content,
            mentions: [],
        };
    }));

    const mergedComments = results.map(result => {
        const formatted = formattedComments.find(fc => fc.id === result.id);

        return {
            ...result,
            content: formatted ? formatted.content : result.content,
        };
    });


    res.json(JSON.parse(JSON.stringify({
        results: mergedComments,
        total,
        statusCounts,
        typeCounts,
    }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
});

export default router;
