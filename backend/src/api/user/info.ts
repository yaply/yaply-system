import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

// Protect this route with the authMiddleware
router.post('/', authMiddleware, async (req: Request, res: Response) => {
    try {
        const { username } = req.body as {
            username: string;
        }

        if (!username) {
            res.status(400).json({ message: 'Missing required arguments.', status: 'error' })
        }

        const { userId, userName, userDisplayName, userPfp } = req.user as {
            userId: string;
            userName: string;
            userDisplayName: string | null;
            userPfp: string | null;
        } || {};

        if (!userId) {
            res.status(400).json({ message: 'Tokens not found.', status: 'error' });
            return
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

        res.status(200).json(JSON.parse(JSON.stringify({
            userInfo: userInfo,
            latestComments: latestComments
        }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' })
        return;
    }
});

export default router;