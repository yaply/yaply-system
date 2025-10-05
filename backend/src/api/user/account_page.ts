import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    try {
        const username = req.user?.userName;

        // Select user info
        const userInfo = await prisma.users.findFirst({
            where: {
                user_name: username
            },
            select: {
                user_email: true,
                oauth_provider: true,
            }
        })

        if (!userInfo) {
            res.status(404).json({ message: 'User not found.', status: 'error' });
            return;
        }
        res.status(200).json({
            userInfo: userInfo,
        })
    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Internal server error.', status: 'error' })
        return;
    }
});

export default router;