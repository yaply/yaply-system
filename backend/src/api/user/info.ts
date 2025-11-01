import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = express.Router();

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

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
    try {
        console.log("BODY:", req.body);

        const { username } = req.body as {
            username: string;
        }

        console.log("USERNAME:", username);

        if (!username) {
            res.status(400).json({ message: 'Missing required arguments.', status: 'error' })
            return;
        }

        // Select user info
        const userInfo = await prisma.users.findFirst({
            where: {
                user_name: username
            },
            select: {
                user_bio: true,
                user_name: true,
                user_id: true,
                user_pfp: true,
                user_display_name: true,
                registered_at: true
            }
        })

        if (!userInfo) {
            res.status(404).json({ message: 'User not found.', status: 'error' });
            return;
        }

        // Select the user's latest 10 comments from the database
        const latestComments = await prisma.comment.findMany({
            where: {
                commenter_id: userInfo.user_id,
                is_deleted: false, // Exclude deleted comments
            },
            orderBy: {
                commented_time: 'desc', // Sort by most recent
            },
            take: 10, // Limit to the latest 10 comments
            select: {
                id: true,
                content: true,
                commented_time: true,
                relevance: true,
                parent_comment_id: true,
                nested_level: true,
                replying_to: {
                    select: {
                        user_name: true,
                        user_display_name: true,
                    },
                },
                attachment: true,
                attachment_is_spoiler: true,
                is_edited: true,
                is_deleted: true,
                commentSection: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
        });

        console.log(latestComments);

        const formattedComments = await formatMentions(latestComments.map(comment => {
            return {
                id: comment.id,
                content: comment.content,
                mentions: [],
            };
        }));


        const mergedComments = latestComments.map(latestComment => {
            const formatted = formattedComments.find(fc => fc.id === latestComment.id);

            return {
                ...latestComment,
                content: formatted ? formatted.content : latestComment.content,
            };
        });


        res.status(200).json(JSON.parse(JSON.stringify({
            userInfo: userInfo,
            latestComments: mergedComments
        }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' })
        return;
    }
});

export default router;