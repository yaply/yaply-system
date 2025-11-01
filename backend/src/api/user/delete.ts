import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 5,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    try {
        const { password } = req.body as {
            password: string;
        }

        if (!password) {
            res.status(400).json({ message: 'Missing required arguments.', status: 'error' })
            return;
        }

        // verify password === user password
        const user = await prisma.users.findUnique({
            where: { user_id: req.user?.userId },
            select: { user_password: true }
        });

        if (!user || !user.user_password) {
            res.status(400).json({ message: 'User not found.', status: 'error' });
            return;
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.user_password);
        if (!isPasswordCorrect) {
            res.status(400).json({ message: 'Password is incorrect.', status: 'error' });
            return;
        }

        try {
            // Use transaction to ensure all deletions happen together
            await prisma.$transaction(async (tx) => {
                // Delete all websites owned by the user (cascades to comments, sections, etc.)
                const deletedWebsites = await tx.website.deleteMany({
                    where: { owner_id: req.user?.userId }
                });

                // Delete OAuth records for this user
                await tx.oAuth.deleteMany({
                    where: { user_id: req.user?.userId }
                });

                // Finally, delete the user account
                await tx.users.delete({
                    where: { user_id: req.user?.userId }
                });

                console.log(`User ${req.user?.userId} and ${deletedWebsites.count} websites deleted successfully`);
            });

            // Clear authentication tokens
            res.clearCookie('access_token', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict'
            });

            res.clearCookie('refresh_token', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict'
            });

            // Redirect to success page
            res.redirect(`${process.env.LANDING_PAGE_URL}/process/delete-account?success=true`);
        } catch (error) {
            console.error('Error deleting user account:', error);
            res.status(500).json({
                message: 'An error occurred while deleting your account. Please try again.',
                status: 'error'
            });
        }
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' })
        return;
    }
});

export default router;