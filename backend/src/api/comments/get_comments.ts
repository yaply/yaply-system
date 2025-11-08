import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';  // Import PrismaClient
import jwt from 'jsonwebtoken';
import geoip from 'geoip-lite';

async function getUserFromToken(req: Request) {
    const authHeader = req.headers['authorization']; // Get the Authorization header

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.log("No Authorization header or malformed header");
        return null; // Return null for unauthenticated users
    }

    const token = authHeader.split(' ')[1]; // Extract the token after "Bearer"

    const secret = process.env.ACCESS_TOKEN_SECRET;
    if (!secret) {
        throw new Error("ACCESS_TOKEN_SECRET is not defined in the environment variables");
    }

    try {
        console.log("Got here!");
        const decoded = jwt.verify(token, secret) as {
            userId: string;
            userName?: string | null;
            userDisplayName?: string | null;
            userPfp?: string | null;
        };
        console.log("Got here! Decoded: ", decoded);
        return decoded.userId; // Return the userId from the token
    } catch (err) {
        console.log("JWT verification failed:", err);
        return null; // In case of an error (e.g., token expired or invalid)
    }
}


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

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    message: "Too many requests, please try again later.",
});

router.get('/', rateLimiter, async (req: Request, res: Response) => {
    const { comment_section_id, parent_comment_id = undefined, offset = 0, sort = "best", highlightComment = "null", must_include = undefined } = req.query as unknown as {
        comment_section_id: string;
        parent_comment_id?: number | undefined;
        offset?: number;
        sort?: string;
        highlightComment?: string;
        must_include?: number | undefined;
    };

    console.log(highlightComment);

    const decoded_comment_section_id = comment_section_id ? decodeURIComponent(comment_section_id) : undefined;

    const limit: number = 200;  // Limit the number of replies per query
    const nested_level: number = 2;

    let sort_type: SORT_TYPE;
    if (isValidSortType(sort.toLowerCase())) {
        sort_type = sort.toLowerCase() as SORT_TYPE;
    } else {
        sort_type = SORT_TYPE.BEST;
    }

    if (!decoded_comment_section_id) {
        res.status(400).json({ message: 'Comment section ID is required', status: 'error' });
        return;
    }

    if (offset !== null && offset !== undefined && isNaN(Number(offset))) {
        res.status(400).json({ message: 'Offset must be a number', status: 'error' });
        return;
    }

    let comments;

    // Helper function to check for more replies
    const getMoreRepliesInfo = async (commentId: number): Promise<{ has_more_replies: boolean, more_replies_count: number }> => {
        const replies = await prisma.comment.findMany({
            where: {
                parent_comment_id: commentId,
            },
        });

        const hasMoreReplies = replies.length > limit;
        const moreRepliesCount = replies.length - limit;

        return { has_more_replies: hasMoreReplies, more_replies_count: moreRepliesCount };
    };

    const userId = await getUserFromToken(req);
    const current_website_id = decodeURIComponent(comment_section_id).split("$$$<<<>>>...")[0];

    const isModerator = !!userId && await prisma.website.findFirst({
        where: {
            id: current_website_id,
            moderators: {
                some: { user_id: userId }
            }
        },
    }) !== null;

    console.log("User ID:", userId);
    console.log("Is user moderator for comment section: ", isModerator);

    const includeCommenter = {
        user_id: true,
        user_name: true,
        user_display_name: true,
        user_pfp: true,
        user_bio: true,
        has_colored_name_effect: true,
        name_color: true,
        glow_color: true,
        glow_enabled: true,
        glow_animation: true,
        enable_name_effect: true,
        ...(!isModerator && {
            bans: {
                where: {
                    website_id: current_website_id,
                    OR: [
                        { unban_at: null },
                        { unban_at: { gt: new Date() } },
                    ],
                },
                select: {
                    reason: true,
                    unban_at: true,
                    issued_by: {
                        select: {
                            user_id: true,
                            user_name: true,
                            user_display_name: true
                        }
                    }
                },
            },
        }),
    };

    if (parent_comment_id) {
        // Fetch comments by matching the nested_level_2_comment_id field
        comments = await prisma.comment.findMany({
            where: {
                OR: [
                    {
                        comment_section_id: decoded_comment_section_id,
                        nested_level_2_comment_id: parent_comment_id.toString(),
                    },
                    ...(highlightComment && !isNaN(Number(highlightComment))
                        ? [{
                            id: Number(highlightComment),
                            comment_section_id: decoded_comment_section_id,
                        }]
                        : []),
                ],
            },
            skip: Number(offset),
            take: Number(limit),
            include: {
                commenter: {
                    select: includeCommenter
                },
                replying_to: {
                    select: {
                        user_id: true,
                        user_display_name: true,
                        user_pfp: true,
                        user_name: true,

                    },
                },
                upvoters: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                    take: 3,
                },
                downvoters: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                    take: 3,
                },
                auto_flags: {
                    select: {
                        auto_flag_id: true,
                    }
                },
                reports: {
                    select: {
                        report_id: true,
                    }
                },
                reports_yaply: {
                    select: {
                        report_id: true,
                    }
                }
            },
        });
    } else {
        // Fetch top-level comments (nested level <= 2)
        comments = await prisma.comment.findMany({
            where: {
                OR: [
                    {
                        comment_section_id: decoded_comment_section_id,
                        nested_level: { lte: nested_level },
                    },
                    ...(highlightComment && !isNaN(Number(highlightComment))
                        ? [{
                            id: Number(highlightComment),
                            comment_section_id: decoded_comment_section_id,
                        }]
                        : []),
                ],
            },
            skip: Number(offset),
            take: Number(limit),
            orderBy: sort_type === SORT_TYPE.BEST
                ? { relevance: 'desc' }
                : sort_type === SORT_TYPE.NEW
                    ? { commented_time: 'desc' }
                    : { commented_time: 'asc' },
            include: {
                commenter: {
                    select: includeCommenter
                },
                replying_to: {
                    select: {
                        user_id: true,
                        user_display_name: true,
                        user_pfp: true,
                        user_name: true,

                    },
                },
                upvoters: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                    take: 3,
                },
                downvoters: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                    take: 3,
                },
                auto_flags: {
                    select: {
                        auto_flag_id: true,
                    }
                },
                reports: {
                    select: {
                        report_id: true,
                    }
                },
                reports_yaply: {
                    select: {
                        report_id: true,
                    }
                }
            },
        });
    }

    if (userId) {
        // Get all comment IDs we fetched
        const commentIds = comments.map(c => c.id);

        // Fetch votes by this user for those comments
        const userVotes = await prisma.comment.findMany({
            where: {
                id: { in: commentIds },
                OR: [
                    { upvoters: { some: { user_id: userId } } },
                    { downvoters: { some: { user_id: userId } } },
                ],
            },
            select: {
                id: true,
                upvoters: {
                    where: { user_id: userId },
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                },
                downvoters: {
                    where: { user_id: userId },
                    select: {
                        user_id: true,
                        user_name: true,
                        user_pfp: true,
                        user_display_name: true,
                    },
                },
            },
        });

        // Merge userVotes into the main comment list
        const userVoteMap = new Map(userVotes.map(v => [v.id, v]));

        for (const comment of comments) {
            const extra = userVoteMap.get(comment.id);
            if (extra) {
                // Merge without duplicates
                const mergeUnique = (arr1: { user_id: string; user_name: string; user_pfp: string | null; user_display_name: string | null; }[], arr2: { user_id: string; user_name: string; user_pfp: string | null; user_display_name: string | null; }[]) => {
                    const seen = new Set();
                    return [...arr1, ...arr2].filter(u => {
                        if (seen.has(u.user_id)) return false;
                        seen.add(u.user_id);
                        return true;
                    });
                };

                comment.upvoters = mergeUnique(comment.upvoters, extra.upvoters);
                comment.downvoters = mergeUnique(comment.downvoters, extra.downvoters);
            }
        }
    }

    comments = comments.filter(comment => {
        const isFlagged = comment.auto_flags.length > 0 || comment.reports.length > 1 || comment.reports_yaply.length > 0;

        if (!isFlagged) return true;

        if (comment.nested_level === 0) {
            // Remove top-level flagged comment entirely
            return false;
        }

        // Redact nested flagged comment
        comment.is_deleted = true;
        comment.content = null;
        comment.attachment = null;
        comment.is_edited = false;
        comment.commenter_id = null;

        return true;
    });

    const highlightedId = highlightComment && !isNaN(Number(highlightComment))
        ? Number(highlightComment)
        : null;

    console.log(highlightedId);

    comments = comments.map(comment => ({
        ...comment,
        isHighlighted: comment.id === highlightedId,
    }));

    // Get the total comment count for the comment section
    const comments_count = offset ? null : await prisma.comment.count({
        where: { comment_section_id: decoded_comment_section_id },
    });

    // Step 1: Fetch the comment section just to get pinned_comment_id
    const commentSection = offset ? null : await prisma.commentSection.findUnique({
        where: {
            id: decoded_comment_section_id,
        },
        select: {
            pinned_comment_id: true,
            is_locked: true,
        },
    });



    // Step 2: If there is a pinned_comment_id, fetch the Comment
    let pinnedComment = null;
    if (commentSection?.pinned_comment_id != null && !offset) {
        pinnedComment = await prisma.comment.findUnique({
            where: {
                id: commentSection.pinned_comment_id,
            },
            include: {
                commenter: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_display_name: true,
                        user_pfp: true,
                        user_bio: true,
                        has_colored_name_effect: true,
                        name_color: true,
                        glow_color: true,
                        glow_enabled: true,
                        glow_animation: true,
                        enable_name_effect: true,
                    },
                },
            },
        });
    }

    // If pinned comment exists, mark it inside the main comments array if present
    if (pinnedComment) {
        console.log("Pinned comment exists.");
        comments = comments.map(comment => ({
            ...comment,
            is_pinned: comment.id === pinnedComment.id
        }));
    }

    // Fetch all moderators for the website via the moderators relation
    // Extract the website ID from comment_section_id by splitting it
    const websiteId = decoded_comment_section_id?.split('$$$<<<>>>')[0];

    if (!websiteId) {
        res.status(400).json({ message: 'Invalid comment section ID format', status: 'error' });
        return;
    }

    // Check if user is already a member of the specific website, and if they aren't, add them as a member starting now
    let user_member_since;
    if (userId) {
        const user = await prisma.users.findUnique({ where: { user_id: userId } })
        if (!user) {
            res.status(404).json({ message: "User not found", status: "error" })
            return;
        }

        const memberFor = (user.member_for as Record<string, number>) || {}

        const now = String(Math.floor(Date.now() / 1000))
        if (!memberFor[websiteId]) {
            const updatedMemberFor = {
                ...memberFor,
                [websiteId]: now, // Unix timestamp
            }

            await prisma.users.update({
                where: { user_id: userId },
                data: { member_for: updatedMemberFor },
            })

            user_member_since = now;
        } else {
            user_member_since = memberFor[websiteId];
        }
    }

    // Fetch moderators for the website
    const moderators = offset ? null : await prisma.website.findUnique({
        where: {
            id: websiteId,
        },
        select: {
            moderators: {
                select: {
                    user_id: true,
                },
            },
        },
    });

    const moderatorIds = moderators?.moderators.map(moderator => moderator.user_id) || [];

    // Update website analystics
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '') as string;
    const realIp = ip.split(',')[0].trim(); // Handle multiple IPs in x-forwarded-for

    const geo = geoip.lookup(realIp);
    const country = geo?.country || 'Unknown';

    await prisma.websiteViewEvent.create({
        data: {
            website_id: current_website_id,
            country: country,
        }
    })

    const theme = await prisma.website.findFirst({
        where: {
            id: current_website_id
        },
        select: {
            theme: true,
        }
    })

    // Return a boolean has_rules indicating if website_rules exists
    const websiteWithRules = await prisma.website.findUnique({
        where: { id: current_website_id },
        select: {
            website_rules: true,
        },
    });
    const has_rules = typeof websiteWithRules?.website_rules === 'string';

    res.json(JSON.parse(JSON.stringify({
        message: 'Comments fetched successfully',
        status: 'success',
        data: {
            comments,
            comments_count,
            pinned_comment: pinnedComment, // Will be the actual comment or null
            mods: moderatorIds, // Array of moderator IDs
            is_locked: commentSection?.is_locked,
            theme,
            has_rules,
            user_member_since
        },
    }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
});

export default router;
