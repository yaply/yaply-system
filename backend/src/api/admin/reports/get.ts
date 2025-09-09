import express from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

const PAGE_SIZE = 10;

router.post('/', authMiddleware, async (req, res) => {
    const { page = 1 } = req.body;
    const adminKey = req.cookies?.admin_key;

    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ error: 'Not authorized' });
        return;
    }

    const pageNumber = Math.max(Number(page), 1);

    try {
        const totalReports = await prisma.yaplyAdminReports.count();
        const totalPages = Math.ceil(totalReports / PAGE_SIZE);

        const reports = await prisma.yaplyAdminReports.findMany({
            skip: (pageNumber - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            orderBy: { created_at: 'desc' },
            select: {
                report_id: true,
                report_reason: true,
                details: true,
                created_at: true,
                resolved_at: true,
                resolved: true,
                delete_at: true,
                resolved_action_taken: true,
                user_id: true,
                comment_id: true,
                comment_section_id: true,
                website_id: true,
                reported_by_id: true,
                reported_by: {
                    select: {
                        user_name: true,
                        user_display_name: true,
                        user_id: true,
                    }
                },
                comment: {
                    select: {
                        commenter: {
                            select: {
                                user_name: true,
                                user_display_name: true,
                                user_id: true,
                            }
                        }
                    }
                },
            }
        });

        // Format the response as requested
        const formatted = reports.map(r => ({
            commenter: r.comment?.commenter || null,
            reports: {
                report_id: r.report_id,
                report_reason: r.report_reason,
                details: r.details,
                created_at: r.created_at,
                resolved_at: r.resolved_at,
                resolved: r.resolved,
                delete_at: r.delete_at,
                resolved_action_taken: r.resolved_action_taken,
                user_id: r.user_id,
                comment_id: r.comment_id,
                comment_section_id: r.comment_section_id,
                website_id: r.website_id,
                reported_by_id: r.reported_by_id,
                reported_by: r.reported_by,
            },
        }));

        res.json({
            reports: formatted,
            totalPages,
            currentPage: pageNumber,
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;