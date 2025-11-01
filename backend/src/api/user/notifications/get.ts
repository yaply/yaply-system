import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

enum NotificationType {
    MENTIONED = 'mentioned',
    REPLIED = 'replied',
    ALL = 'all',
}

interface NotificationResponse {
    id: number;
    read: boolean;
    created_at: Date | bigint; // allow bigint if not converted yet
    type: 'mentioned' | 'replied' | 'all';
    source_user: {
        user_id: string;
        user_name: string;
        user_display_name: string | null;
        user_pfp: string | null;
    };
    comment: CommentResponse | null;
}

interface CommentResponse {
    id: number;
    content: string | null;
    attachment: string | null;
    attachment_is_spoiler: boolean | null;
    commented_time: Date | bigint;
    relevance: string | number;
    parent_comment_id: number | null,
    nested_level: string | number;
    replying_to: {
        user_name: string | undefined,
        user_display_name: string | undefined | null,
    } | null;
    is_edited: boolean | null,
    is_deleted: boolean | null,
    commentSection: {
        id: string;
        title: string;
    } | null;
}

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
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    try {
        const { page, type } = req.body as {
            page: number;
            type: NotificationType;
        };

        if (page === undefined || type === undefined) {
            res.status(400).json({ message: 'Missing required arguments.', status: 'error' });
            return;
        }

        const userData = {
            userId: req.user?.userId,
            userName: req.user?.userName,
            userDisplayName: req.user?.userDisplayName,
            userPfp: req.user?.userPfp,
        }

        const take = 50;
        const skip = (page - 1) * take;

        // Main query `where` clause
        const where: any = {
            user_id: req.user?.userId,
            comment: {
                is_deleted: false,
            },
        };

        // Type filter if not ALL
        if (type !== NotificationType.ALL) {
            where.type = type;
        }

        // Fetch notifications
        const notifications = await prisma.notification.findMany({
            where,
            orderBy: { created_at: 'desc' },
            skip,
            take,
            include: {
                source_user: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_display_name: true,
                        user_pfp: true,
                    },
                },
                comment: {
                    select: {
                        id: true,
                        content: true,
                        attachment: true,
                        attachment_is_spoiler: true,
                        relevance: true,
                        parent_comment_id: true,
                        nested_level: true,
                        replying_to: {
                            select: {
                                user_name: true,
                                user_display_name: true,
                            }
                        },
                        is_edited: true,
                        is_deleted: true,
                        commentSection: {
                            select: {
                                id: true,
                                title: true,
                            },
                        },
                    },
                },
            },
        });

        const response: NotificationResponse[] = notifications.map((n): NotificationResponse => ({
            id: n.id,
            read: n.read,
            created_at: n.created_at,
            type: n.type,
            source_user: {
                user_id: n.source_user.user_id,
                user_name: n.source_user.user_name,
                user_display_name: n.source_user.user_display_name,
                user_pfp: n.source_user.user_pfp,
            },
            comment: n.comment
                ? {
                    id: n.comment.id,
                    content: n.comment.content,
                    attachment: n.comment.attachment,
                    attachment_is_spoiler: n.comment.attachment_is_spoiler,
                    nested_level: n.comment.nested_level,
                    relevance: n.comment.relevance,
                    parent_comment_id: n.comment.parent_comment_id,
                    replying_to: {
                        user_name: n.comment.replying_to?.user_name,
                        user_display_name: n.comment.replying_to?.user_display_name,
                    },
                    is_edited: n.comment.is_edited,
                    is_deleted: n.comment.is_deleted,
                    commented_time: n.created_at,
                    commentSection: n.comment.commentSection
                        ? {
                            id: n.comment.commentSection.id,
                            title: n.comment.commentSection.title,
                        }
                        : null,
                }
                : null,
        }));


        // Format mentions in each comment (if any) in the notifications
        const commentsToFormat = response
            .filter(n => n.comment && n.comment.content)
            .map(n => ({
                id: n.comment!.id,
                content: n.comment!.content,
                mentions: [],
            }));

        if (commentsToFormat.length > 0) {
            const formattedComments = await formatMentions(commentsToFormat);

            // Map formatted content back to notifications
            response.forEach(n => {
                if (n.comment && n.comment.content) {
                    const formatted = formattedComments.find(fc => fc.id === n.comment!.id);
                    if (formatted) {
                        n.comment.content = formatted.content;
                    }
                }
            });
        }


        // Count unread notifications
        let [unreadTotal, unreadReplied, unreadMentioned]: [number | null, number | null, number | null] = [null, null, null];
        let [totalAmount]: [number | null] = [null];
        if (type === NotificationType.ALL) {
            [unreadTotal, unreadReplied, unreadMentioned] = await Promise.all([
                prisma.notification.count({
                    where: {
                        user_id: req.user?.userId,
                        read: false,
                    },
                }),
                prisma.notification.count({
                    where: {
                        user_id: req.user?.userId,
                        read: false,
                        type: NotificationType.REPLIED,
                    },
                }),
                prisma.notification.count({
                    where: {
                        user_id: req.user?.userId,
                        read: false,
                        type: NotificationType.MENTIONED,
                    },
                }),
            ]);

            totalAmount = await prisma.notification.count({
                where: {
                    user_id: req.user?.userId,
                    type: type === NotificationType.ALL ? undefined : type,
                },
            });
        }
        else if (type === NotificationType.REPLIED) {
            totalAmount = await prisma.notification.count({
                where: {
                    user_id: req.user?.userId,
                    type: type === NotificationType.REPLIED ? undefined : type,
                },
            });
        }
        else if (type === NotificationType.MENTIONED) {
            totalAmount = await prisma.notification.count({
                where: {
                    user_id: req.user?.userId,
                    type: type === NotificationType.MENTIONED ? undefined : type,
                },
            });
        }

        res.status(200).json(JSON.parse(JSON.stringify({
            userData,
            notifications: response,
            totalAmount: totalAmount || null,
            unread: {
                all: unreadTotal || null,
                replied: unreadReplied || null,
                mentioned: unreadMentioned || null,
            },
        }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));

    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' });
    }
});

export default router;