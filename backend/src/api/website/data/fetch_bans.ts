import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

router.get('/:websiteId', async (req, res) => {
    const { websiteId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const type = (req.query.type as string) || 'all';
    const take = 10;
    const skip = (page - 1) * take;

    let where: any = { website_id: websiteId };

    if (type === 'muted') {
        // Non-permanent bans: unban_at is not null
        where.unban_at = { not: null };
    } else if (type === 'banned') {
        // Permanent bans: unban_at is null
        where.unban_at = null;
    }

    const bans = await prisma.websiteBan.findMany({
        where,
        skip,
        take,
        orderBy: { banned_at: 'desc' },
        include: {
            user: true,
            issued_by: true,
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
    }));

    res.json({ page, bans: result });
});

export default router;