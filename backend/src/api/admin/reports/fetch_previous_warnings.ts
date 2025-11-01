import express from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

interface Comment {
    content: string | null;
    attachment: string | null;
    mentions?: string[];
}

const MENTION_REGEX = /@(\w+)/g;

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
    const adminKey = req.cookies?.admin_key;
    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(403).json({ error: 'Unauthorized' });
        return;
    }

    const { user_id } = req.body;
    if (!user_id) {
        res.status(400).json({ error: 'user_id is required' });
        return;
    }

    try {
        const warnings = await prisma.yaplyAdminWarnings.findMany({
            where: { user_id },
            orderBy: { issued_on: 'desc' },
        });

        // Format mentions in warning comments
        const commentsToFormat: Comment[] = warnings.map((warning: { comment_content: any; comment_attachment: any; }) => ({
            content: warning.comment_content,
            attachment: warning.comment_attachment
        }));

        const formattedComments = await formatMentions(commentsToFormat);

        // Reassign formatted content and mentions back to warnings
        interface YaplyAdminWarning {
            comment_content: string | null;
            comment_attachment: string | null;
            user_id: string;
            issued_on: Date;
            [key: string]: any; // For other possible fields
        }

        interface FormattedComment {
            content: string;
            attachment: string | null;
            mentions: string[];
        }

        (warnings as YaplyAdminWarning[]).forEach((warning: YaplyAdminWarning, idx: number) => {
            const formatted: FormattedComment = formattedComments[idx];
            warning.comment_content = formatted.content;
            warning.comment_attachment = formatted.attachment;
            (warning as YaplyAdminWarning & { mentions?: string[] }).mentions = formatted.mentions;
        });

        res.json({ warnings });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch warnings' });
    }
});

export default router;