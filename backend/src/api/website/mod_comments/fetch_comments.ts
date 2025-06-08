import { Request, Response } from "express";
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

export async function fetchComments(req: Request, res: Response) {
    const { websiteId, type, sort, search, status, page = 1 } = req.body;
    const userId = req.user?.userId;

    // 1. Check website exists and user is moderator
    const website = await prisma.website.findUnique({
        where: { id: websiteId },
        include: { moderators: { select: { user_id: true } } },
    });
    if (!website) return res.status(404).json({ error: "Website not found" });
    if (!website.moderators.some((m) => m.user_id === userId))
        return res.status(403).json({ error: "Forbidden" });

    // 2. Build filters
    const filters: any = {
        commentSection: { website_id: websiteId },
    };

    // Type filter
    if (type === "flagged") filters.auto_flags = { some: {} };
    else if (type === "reported") filters.reports = { some: {} };
    else if (type === "regular") {
        filters.auto_flags = { none: {} };
        filters.reports = { none: {} };
    }

    // Status filter
    if (status !== "all") {
        if (status === "pending") filters.is_deleted = false; // Example, adjust as needed
        else if (status === "approved") filters.is_deleted = false;
        else if (status === "deleted") filters.is_deleted = true;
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
    if (sort === "newest") orderBy = { commented_time: "desc" };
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
                commenter: { select: { user_name: true, user_display_name: true } },
                reports: true,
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
            pending: await prisma.comment.count({
                where: {
                    ...filters,
                    Reports: { some: { resolved: false, delete_at: null } }
                }
            }),
            approved: await prisma.comment.count({
                where: {
                    ...filters,
                    Reports: { some: { resolved: true, delete_at: null } }
                }
            }),
            deleted: await prisma.comment.count({
                where: {
                    ...filters,
                    Reports: { some: { delete_at: { not: null } } }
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

    res.json({
        results,
        total,
        statusCounts,
        typeCounts,
    });
}
