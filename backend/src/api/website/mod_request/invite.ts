import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

router.post('/', authMiddleware, async (req: Request, res: Response) => {
    console.log(req.body);
    const { userName, websiteId } = req.body;
    console.log(userName, websiteId);

    if (!userName || !websiteId) {
        res.status(400).json({ message: 'userName and websiteId are required.', status: 'error' });
        return;
    }

    try {
        const user = await prisma.users.findUnique({ where: { user_name: userName }, select: { user_id: true } });
        const website = await prisma.website.findUnique({ where: { id: websiteId } });

        if (!user || !website) {
            res.status(404).json({ message: 'User or Website not found.', status: 'error' });
            return;
        }

        await prisma.websiteModInvitations.create({
            data: {
                invited_user_id: user.user_id,
                for_website_id: websiteId,
            },
        });

        res.json({ message: 'Invitation sent successfully.', status: 'success' });
        return;
    } catch (error) {
        res.status(500).json({ message: 'Internal server error.', status: 'error' });
        return;
    }
});

export default router;