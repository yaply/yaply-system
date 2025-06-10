import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

type CommentType = "all" | "regular" | "flagged" | "reported";
type SortType = "newest" | "oldest" | "relevant";
type StatusType = "all" | "pending" | "approved" | "deleted";

const PAGE_SIZE = 10;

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

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { websiteId, type, sort, search, status, page = 1 } = req.body;
    const userId = req.user?.userId;

    // 1. Check website exists and user is moderator
    const website = await prisma.website.findUnique({
        where: { id: websiteId },
        include: { moderators: { select: { user_id: true } } },
    });
    if (!website) {
        res.status(404).json({ error: "Website not found" });
        return;
    }
    if (!website.moderators.some((m) => m.user_id === userId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
    }

    // 2. Build filters
    const filters: any = {
        commentSection: { website_id: websiteId },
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

    // Status filter
    if (status !== "all") {
        if (status === "pending") {
            orConditions.push(
                { reports: { some: { resolved_at: null } } },
                { auto_flags: { some: { resolved_at: null } } }
            );
        } else if (status === "approved") {
            orConditions.push(
                {
                    reports: {
                        some: {
                            resolved_at: { not: null },
                            delete_at: null
                        }
                    }
                },
                {
                    auto_flags: {
                        some: {
                            resolved_at: { not: null },
                            delete_at: null
                        }
                    }
                }
            );
        } else if (status === "deleted") {
            orConditions.push(
                {
                    reports: {
                        some: {
                            OR: [
                                { delete_at: { not: null } },
                                { resolved_at: { not: null } }
                            ]
                        }
                    }
                },
                {
                    auto_flags: {
                        some: {
                            OR: [
                                { delete_at: { not: null } },
                                { resolved_at: { not: null } }
                            ]
                        }
                    }
                }
            );
        }
    }

    // Finally attach OR if needed
    if (orConditions.length > 0) {
        filters.OR = orConditions;
    }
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

    // 3. Sorting
    let orderBy: any = {};
    if (sort === "recent") orderBy = { commented_time: "desc" };
    else if (sort === "oldest") orderBy = { commented_time: "asc" };
    else if (sort === "relevant") orderBy = { relevance: "desc" };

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
                    reports: { some: { resolved: false, delete_at: null } }
                }
            }),
            approved: await prisma.comment.count({
                where: {
                    ...filters,
                    reports: { some: { resolved: true, delete_at: null } }
                }
            }),
            deleted: await prisma.comment.count({
                where: {
                    ...filters,
                    reports: { some: { delete_at: { not: null } } }
                }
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

    res.json(JSON.parse(JSON.stringify({
        results,
        total,
        statusCounts,
        typeCounts,
    }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
});

export default router;
