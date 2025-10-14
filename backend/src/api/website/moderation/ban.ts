import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

// Endpoint to ban a user from a website
router.post('/', authMiddleware, async (req: Request, res: Response) => {
    const { website_id, user_id, banned_user_id, ban_reason, ban_permanent, ban_for_time, delete_comments, comment_id } = req.body as {
        website_id: string;
        user_id: string;
        banned_user_id: string;
        ban_reason?: string;
        ban_permanent: boolean;
        ban_for_time?: string;
        delete_comments?: string;
        comment_id: string;
    };

    console.log("Ban for time:", ban_for_time);
    console.log("Ban permanent:", ban_permanent);

    if (website_id === undefined || user_id === undefined || banned_user_id === undefined || ban_permanent === undefined || delete_comments === undefined) {
        res.status(400).json({ message: 'Missing required fields.', status: 'error' });
        return;
    }

    if (user_id !== req.user?.userId) {
        res.status(400).json({ message: 'You may not perform actions on behalf of another user.', status: 'error' });
        return;
    }

    try {
        // Check if the website exists and if the user is a moderator
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            include: { moderators: true },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const isModerator = website.moderators.some(moderator => moderator.user_id === req.user?.userId);

        if (!isModerator) {
            res.status(403).json({ message: 'You do not have permission to ban users on this website.', status: 'error' });
            return;
        }

        if (isModerator && website.moderators.some(moderator => moderator.user_id === banned_user_id)) {
            res.status(403).json({ message: 'You may not ban other moderators.', status: 'error' });
            return;
        }

        // Check if the user is already banned
        const existingBan = await prisma.websiteBan.findFirst({
            where: {
                website_id: website_id,
                user_id: banned_user_id,
            },
        });

        if (existingBan) {
            res.status(400).json({ message: 'User is already banned from this website.', status: 'error' });
            return;
        }

        const comment = await prisma.comment.findUnique({
            where: {
                id: Number(comment_id),
            },
            select: {
                content: true,
                attachment: true,
            },
        });

        let reason = ban_reason || 'No reason provided';
        reason += ` | Comment Content: ${comment?.content || 'No content'} | Attachment (if any): ${comment?.attachment || 'No attachment'}`;


        // Create a new ban entry
        const banData = {
            website_id: website_id,
            user_id: banned_user_id,
            reason: reason,
            unban_at: ban_permanent ? null : ban_for_time ? new Date(Date.now() + parseInt(ban_for_time) * 1000) : null,
            issued_by_id: req.user?.userId || null,
        };

        await prisma.websiteBan.create({
            data: banData,
        });

        await prisma.moderationHistory.create({
            data: {
                website_id: banData.website_id,
                user_id: banned_user_id,
                issued_by_id: req.user?.userId || null,
                reason: reason,
                created_at: new Date(),
                type: ban_permanent ? 'ban' : 'mute',
            },
        });

        if (delete_comments !== undefined && delete_comments !== "Don't delete comments") {
            // Parse the delete_comments duration
            const durationMapping: { [key: string]: number } = {
                "1 day": 1,
                "7 days": 7,
                "14 days": 14,
            };

            const daysToDelete = durationMapping[delete_comments];
            if (daysToDelete !== undefined) {
                const deleteBeforeDate = new Date();
                deleteBeforeDate.setDate(deleteBeforeDate.getDate() - daysToDelete);

                // Delete comments from the banned user within the specified time range
                const commentsToUpdate = await prisma.comment.findMany({
                    where: {
                        commenter_id: banned_user_id,
                        commented_time: {
                            gte: deleteBeforeDate,
                        },
                    },
                });

                for (const comment of commentsToUpdate) {
                    await prisma.comment.update({
                        where: { id: comment.id },
                        data: {
                            is_deleted: true,
                            content: null,
                            attachment: null,
                            is_edited: false,
                            commenter_id: null,
                        },
                    });
                }
            }
        }

        res.status(200).json({ message: 'User has been banned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;