import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

router.get('/:websiteId', async (req, res) => {
    const { websiteId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const type = (req.query.type as string) || 'all';
    const search = (req.query.search as string) || '';
    const take = 10;
    const skip = (page - 1) * take;

    let where: any = { website_id: websiteId };

    if (type === 'muted') {
        where.unban_at = { not: null };
    } else if (type === 'banned') {
        where.unban_at = null;
    }

    if (search) {
        where.OR = [
            { user: { user_display_name: { contains: search, mode: 'insensitive' } } },
            { user: { user_name: { contains: search, mode: 'insensitive' } } }
        ];
    }

    // Count logic
    let counts: any = undefined;
    if (type === 'all' && page === 1 && !search) {
        const [all, muted, banned] = await Promise.all([
            prisma.websiteBan.count({ where: { website_id: websiteId } }),
            prisma.websiteBan.count({ where: { website_id: websiteId, unban_at: { not: null } } }),
            prisma.websiteBan.count({ where: { website_id: websiteId, unban_at: null } }),
        ]);
        counts = { all, muted, banned };
    }

    const bans = await prisma.websiteBan.findMany({
        where,
        skip,
        take,
        orderBy: { banned_at: 'desc' },
        include: {
            user: {
                select: {
                    user_id: true,
                    user_name: true,
                    user_pfp: true,
                    user_display_name: true,
                    user_email: true,
                }
            },
            issued_by: {
                select: {
                    user_id: true,
                    user_name: true,
                    user_pfp: true,
                    user_display_name: true,
                }
            },
            website: { select: { url: true } },
        },
    });

    const result = bans.map(ban => ({
        id: ban.id,
        website: ban.website.url,
        reason: ban.reason,
        banned_at: ban.banned_at,
        unban_at: ban.unban_at,
        user: ban.user,
        issued_by: ban.issued_by,
        status: ban.unban_at === null ? 'banned' : 'muted',
    }));

    res.json({ page, bans: result, counts });
});

export default router;