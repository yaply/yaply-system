import { PrismaClient } from "@prisma/client";

const ttlByPeriod = {
    SEVEN_DAYS: 7 * 24 * 60 * 60,         // 7 days in seconds
    THIRTY_DAYS: 30 * 24 * 60 * 60,       // 30 days in seconds
    NINETY_DAYS: 90 * 24 * 60 * 60,       // 90 days in seconds
    ONE_YEAR: 365 * 24 * 60 * 60,         // 1 year in seconds
}

async function computeAnalytics(website_id: string, period: 'SEVEN_DAYS' | 'THIRTY_DAYS' | 'NINETY_DAYS' | 'ONE_YEAR', prisma: PrismaClient) {
    const TIME = Math.floor(((Date.now() / 1000))) - ttlByPeriod[period];

    let data = {
        total_comments: '0',
        total_comments__percentage_change: '0%',
        active_users: '0',
        active_users__percentage_change: '0%',
        total_views: '0',
        total_views__percentage_change: '0%',
        flagged_content: '0',
        flagged_content__percentage_change: '0%',
        top_moderators: {},
        top_commenters: {},
        total_reported: '0',
        pending_review: '0',
        total_banned: '0',
        total_auto_flagged: '0',
        active_timeouts: '0',
        top_moderators_by_bans: {},
        top_moderators_by_mutes: {},
        top_moderators_by_warns: {},
        top_countries: {},

        comments_chart: {},
        users_chart: {},
    }

    // Compute data now

    // 1. Count total comments created AFTER TIME and that belong to website_id
    const totalComments = await prisma.comment.count({
        where: {
            commented_time: {
                gt: new Date(TIME),
            },
            commentSection: {
                website_id: website_id,
            },
            is_deleted: false,
        },
    });
    data.total_comments = totalComments.toString();

    // To count percentage change from previous period
    const prevPeriodStart = new Date(TIME - ttlByPeriod[period]);
    const prevPeriodEnd = new Date(TIME);
    const prevPeriodComments = await prisma.comment.count({
        where: {
            commented_time: {
                gt: prevPeriodStart,
                lt: prevPeriodEnd,
            },
            commentSection: {
                website_id: website_id,
            },
            is_deleted: false,
        },
    });

    // Calculate percentage change
    let percentChange = 0;
    if (prevPeriodComments === 0) {
        percentChange = totalComments === 0 ? 0 : 100;
    } else {
        percentChange = Math.round(((totalComments - prevPeriodComments) / prevPeriodComments) * 100);
    }
    data.total_comments__percentage_change = `${percentChange >= 0 ? '' : '-'}${Math.abs(percentChange)}%`;

    // 2. Count total flagged content AFTER TIME (Reports + AutoFlag)
    const totalReports = await prisma.reports.count({
        where: {
            website_id: website_id,
            created_at: {
                gt: TIME,
            },
        },
    });
    const totalAutoFlagged = await prisma.autoFlag.count({
        where: {
            commentSection: {
                website_id: website_id,
            },
            created_at: {
                gt: TIME,
            },
        },
    });
    console.log("Total autoflagged:", totalAutoFlagged);
    console.log("Time:", TIME);
    console.log("Website_ID:", website_id);
    data.total_reported = totalReports.toString();
    data.total_auto_flagged = totalAutoFlagged.toString();
    data.flagged_content = (totalReports + totalAutoFlagged).toString();

    // To count percentage change from previous period
    const totalReports__percentage_change = await prisma.reports.count({
        where: {
            website_id: website_id,
            created_at: {
                gt: prevPeriodStart.getTime(),
                lt: prevPeriodEnd.getTime(),
            },
        },
    });
    const totalAutoFlagged__percentage_change = await prisma.autoFlag.count({
        where: {
            commentSection: {
                website_id: website_id,
            },
            created_at: {
                gt: prevPeriodStart.getTime(),
                lt: prevPeriodEnd.getTime(),
            },
        },
    });

    // Calculate percentage change
    let percentChange__flagged = 0;
    const prevFlagged = totalReports__percentage_change + totalAutoFlagged__percentage_change;
    const currFlagged = totalReports + totalAutoFlagged;
    if (prevFlagged === 0) {
        percentChange__flagged = currFlagged === 0 ? 0 : 100;
    } else {
        percentChange__flagged = Math.round(((currFlagged - prevFlagged) / prevFlagged) * 100);
    }
    data.flagged_content__percentage_change = `${percentChange__flagged >= 0 ? '' : '-'}${Math.abs(percentChange__flagged)}%`;

    // 3. Pending review (unresolved reports + unresolved autoflags)
    const pendingReports = await prisma.reports.count({
        where: {
            website_id: website_id,
            resolved: false,
        },
    });
    const pendingAutoFlags = await prisma.autoFlag.count({
        where: {
            commentSection: {
                website_id: website_id,
            },
            resolved: false,
        },
    });
    data.pending_review = (pendingReports + pendingAutoFlags).toString();

    // 4. Active Users
    // Count unique user_ids in WebsiteActivityEvent for this website and period
    const activeUsersGroup = await prisma.websiteActivityEvent.groupBy({
        by: ['user_id'],
        where: {
            website_id: website_id,
            user_id: { not: null },
            created_at: { gt: new Date(TIME) },
        },
    });
    const activeUsers = activeUsersGroup.length;
    data.active_users = activeUsers.toString();

    // Calculate percentage change

    const activeUsersPrevGroup = await prisma.websiteActivityEvent.groupBy({
        by: ['user_id'],
        where: {
            website_id: website_id,
            user_id: { not: null },
            created_at: { gt: prevPeriodStart, lt: prevPeriodEnd },
        },
    });
    const activeUsers__percentage_change = activeUsersPrevGroup.length;

    let percentChange__active_users = 0;
    if (activeUsers__percentage_change === 0) {
        percentChange__active_users = activeUsers === 0 ? 0 : 100;
    } else {
        percentChange__active_users = Math.round(((activeUsers - activeUsers__percentage_change) / activeUsers__percentage_change) * 100);
    }
    data.active_users__percentage_change = `${percentChange__active_users >= 0 ? '' : '-'}${Math.abs(percentChange__active_users)}%`;

    // 5. Total Views
    // Count WebsiteViewEvent for this website and period
    const totalViews = await prisma.websiteViewEvent.count({
        where: {
            website_id: website_id,
            created_at: { gt: new Date(TIME) },
        },
    });
    data.total_views = totalViews.toString();

    // Calculate percentage change

    const totalViews__percentage_change = await prisma.websiteViewEvent.count({
        where: {
            website_id: website_id,
            created_at: { gt: prevPeriodStart, lt: prevPeriodEnd },
        },
    });

    let percentChange__total_views = 0;
    if (totalViews__percentage_change === 0) {
        percentChange__total_views = totalViews === 0 ? 0 : 100;
    } else {
        percentChange__total_views = Math.round(((totalViews - totalViews__percentage_change) / totalViews__percentage_change) * 100);
    }
    data.total_views__percentage_change = `${percentChange__total_views >= 0 ? '' : '-'}${Math.abs(percentChange__total_views)}%`;


    // Group by country and count
    const countryCounts = await prisma.websiteViewEvent.groupBy({
        by: ['country'],
        where: {
            website_id: website_id,
            created_at: { gt: new Date(TIME) },
            country: { not: null },
        },
        _count: {
            country: true,
        },
    });

    // Compute total views for percentage calculation
    const totalCountryViews = countryCounts.reduce((sum: any, row: { _count: { country: any; }; }) => sum + row._count.country, 0);

    // Build sorted country percentage object
    const topCountries: Record<string, string> = {};
    countryCounts
        .sort((a: { _count: { country: number; }; }, b: { _count: { country: number; }; }) => b._count.country - a._count.country)
        .forEach((row: { country: string | null; _count: { country: number; }; }) => {
            if (row.country !== null) {
                const percent = totalCountryViews === 0 ? 0 : Math.round((row._count.country / totalCountryViews) * 100);
                topCountries[row.country] = `${percent}%`;
            }
        });

    data.top_countries = topCountries;

    // 6. Total Banned
    // Count WebsiteBan where website_id matches and banned_at > TIME
    const totalBanned = await prisma.websiteBan.count({
        where: {
            website_id: website_id,
            banned_at: { gt: new Date(TIME) },
        },
    });
    data.total_banned = totalBanned.toString();

    // 7. Active Timeouts
    // Count WebsiteBan where website_id matches, unban_at is not null, and banned_at > TIME
    const activeTimeouts = await prisma.websiteBan.count({
        where: {
            website_id: website_id,
            unban_at: { not: null },
            banned_at: { gt: new Date(TIME) },
        },
    });
    data.active_timeouts = activeTimeouts.toString();

    // 8. Top moderators

    // Helper function to format moderator data
    async function getModeratorInfo(user_id: string) {
        const user = await prisma.users.findUnique({
            where: { user_id },
            select: { user_display_name: true, user_pfp: true }
        });
        return {
            user_display_name: user?.user_display_name || "",
            user_pfp: user?.user_pfp || ""
        };
    }

    // Get all moderation actions for this website and period
    const moderationActions = await prisma.moderationHistory.findMany({
        where: {
            website_id: website_id,
            created_at: { gt: new Date(TIME) },
            issued_by_id: { not: null },
            is_automatic: false,
        },
        select: {
            issued_by_id: true,
            type: true,
        }
    });

    // Aggregate actions by moderator and type
    const modStats: Record<string, { total: number, ban: number, mute: number, warning: number }> = {};
    for (const action of moderationActions) {
        const modId = action.issued_by_id!;
        if (!modStats[modId]) modStats[modId] = { total: 0, ban: 0, mute: 0, warning: 0 };
        modStats[modId].total += 1;
        if (action.type === "ban") modStats[modId].ban += 1;
        if (action.type === "mute") modStats[modId].mute += 1;
        if (action.type === "warning") modStats[modId].warning += 1;
    }

    // Helper to get sorted top moderators by field
    async function getTopModeratorsBy(field: "total" | "ban" | "mute" | "warning") {
        const sorted = Object.entries(modStats)
            .filter(([_, stats]) => stats[field] > 0)
            .sort((a, b) => b[1][field] - a[1][field])
            .slice(0, 5);

        const result: Record<string, any> = {};
        let idx = 1;
        for (const [modId, stats] of sorted) {
            const info = await getModeratorInfo(modId);
            result[idx] = {
                ...info,
                amount_of_actions: stats[field]
            };
            idx++;
        }
        return result;
    }

    data.top_moderators = await getTopModeratorsBy("total");
    data.top_moderators_by_bans = await getTopModeratorsBy("ban");
    data.top_moderators_by_mutes = await getTopModeratorsBy("mute");
    data.top_moderators_by_warns = await getTopModeratorsBy("warning");

    // Top commenters
    // Count comments per user after TIME, for this website, not deleted, group by commenter_id
    const topCommentersRaw = await prisma.comment.groupBy({
        by: ['commenter_id'],
        where: {
            commented_time: { gt: new Date(TIME) },
            is_deleted: false,
            commentSection: {
                website_id: website_id,
            },
            commenter_id: { not: null },
        },
        _count: {
            commenter_id: true,
        },
        orderBy: {
            _count: {
                commenter_id: 'desc',
            },
        },
        take: 5,
    });

    const top_commenters: Record<string, any> = {};
    let idx = 1;
    for (const row of topCommentersRaw) {
        const user = await prisma.users.findUnique({
            where: { user_id: row.commenter_id! },
            select: { user_display_name: true, user_pfp: true }
        });
        top_commenters[idx] = {
            user_display_name: user?.user_display_name || "",
            user_pfp: user?.user_pfp || "",
            comment_count: row._count.commenter_id,
        };
        idx++;
    }
    data.top_commenters = top_commenters;

    // Build comments_chart and users_chart

    // Determine number of days for the period
    const periodDays: Record<typeof period, number> = {
        SEVEN_DAYS: 7,
        THIRTY_DAYS: 30,
        NINETY_DAYS: 90,
        ONE_YEAR: 365,
    };
    const days = periodDays[period];

    // Prepare date buckets (most recent day at index 0)
    const chartData: Array<{ date: string, day: string, comments: number, users: number }> = [];
    const now = new Date();
    for (let i = 0; i < days; i++) {
        const date = new Date(now);
        date.setHours(0, 0, 0, 0);
        date.setDate(now.getDate() - i);
        chartData.push({
            date: date.toISOString().split('T')[0],
            day: date.toLocaleDateString('en-US', { weekday: 'short' }),
            comments: 0,
            users: 0,
        });
    }

    // Map date string to index for quick lookup
    const dateToIndex: Record<string, number> = {};
    chartData.forEach((row, idx) => {
        dateToIndex[row.date] = idx;
    });

    // Fetch comments count per day
    const commentsPerDay = await prisma.comment.groupBy({
        by: ['commented_time'],
        where: {
            commented_time: { gt: new Date(now.getTime() - days * 24 * 60 * 60 * 1000) },
            is_deleted: false,
            commentSection: { website_id },
        },
        _count: { commented_time: true },
    });

    // Aggregate comments by date
    for (const row of commentsPerDay) {
        const date = new Date(row.commented_time);
        date.setHours(0, 0, 0, 0);
        const dateStr = date.toISOString().split('T')[0];
        if (dateToIndex[dateStr] !== undefined) {
            chartData[dateToIndex[dateStr]].comments += row._count.commented_time;
        }
    }

    // Fetch unique users per day
    const usersPerDayRaw = await prisma.websiteActivityEvent.findMany({
        where: {
            website_id,
            user_id: { not: null },
            created_at: { gt: new Date(now.getTime() - days * 24 * 60 * 60 * 1000) },
        },
        select: {
            user_id: true,
            created_at: true,
        },
    });

    // Aggregate unique users per day
    const usersPerDayMap: Record<string, Set<string>> = {};
    for (const row of usersPerDayRaw) {
        const date = new Date(row.created_at);
        date.setHours(0, 0, 0, 0);
        const dateStr = date.toISOString().split('T')[0];
        if (!usersPerDayMap[dateStr]) usersPerDayMap[dateStr] = new Set();
        usersPerDayMap[dateStr].add(row.user_id!);
    }
    for (const dateStr in usersPerDayMap) {
        if (dateToIndex[dateStr] !== undefined) {
            chartData[dateToIndex[dateStr]].users = usersPerDayMap[dateStr].size;
        }
    }

    // Assign to data
    data.comments_chart = chartData.map(row => ({
        date: row.date,
        day: row.day,
        comments: row.comments,
    }));
    data.users_chart = chartData.map(row => ({
        date: row.date,
        day: row.day,
        users: row.users,
    }));

    return data;
}

export default computeAnalytics;