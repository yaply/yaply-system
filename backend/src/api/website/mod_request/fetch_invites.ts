import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.get('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;

        const invites = await prisma.websiteModInvitations.findMany({
            where: { invited_user_id: userId },
            include: {
                for_website: {
                    select: {
                        id: true,
                        name: true,
                        url: true,
                        owner: {
                            select: {
                                user_id: true,
                                user_name: true,
                                user_display_name: true,
                                user_pfp: true,
                            },
                        },
                    },
                },
            },
        });

        const result = invites.map((invite => ({
            website: {
                id: invite.for_website.id,
                name: invite.for_website.name,
                url: invite.for_website.url,
            },
            owner: invite.for_website.owner,
            invited_at: invite.invited_at,
            invitation_id: invite.id,
            invited_for: invite.invited_for,
        })));

        res.json(JSON.parse(JSON.stringify({
            result
        }, (key, value) => typeof value === 'bigint' ? value.toString() : value)));
    } catch (err) {
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
