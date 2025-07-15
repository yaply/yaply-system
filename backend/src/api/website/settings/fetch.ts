import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', authMiddleware, async (req: Request, res: Response) => {
    const website_id = req.query.website_id as string;

    if (!website_id) {
        res.status(400).json({ message: 'website_id is required.', status: 'error' });
        return;
    }

    // Check ownership
    const website = await prisma.website.findUnique({
        where: { id: website_id },
        select: {
            owner_id: true,
            minimum_account_age_in_days: true,
            enable_auto_flag: true,
            bad_word_filter: true,
            spam_protection: true,
            auto_action_rules: true,
            theme: true,
        },
    });

    if (!website) {
        res.status(404).json({ message: 'Website not found.', status: 'error' });
        return;
    }

    if (website.owner_id !== req.user?.userId) {
        res.status(403).json({ message: 'You are not the owner of this website.', status: 'error' });
        return;
    }

    res.json({
        minimum_account_age_in_days: website.minimum_account_age_in_days,
        enable_auto_flag: website.enable_auto_flag,
        bad_word_filter: website.bad_word_filter,
        spam_protection: website.spam_protection,
        auto_action_rules: website.auto_action_rules,
        theme: website.theme,
        status: 'success',
    });
});

export default router;
