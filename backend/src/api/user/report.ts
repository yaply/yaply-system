import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

const REASONS = [
    "User is not following Yaply's Terms of Service or Guidelines.",
    "User is under the age of 13.",
    "I do not agree with this user.",
    "User is spamming.",
    "User is breaking website rules.",
    "I do not agree with this user.",
]

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Protect this route with the authMiddleware
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    try {
        const { userId } = req.user as {
            userId: string; // should we allow banned people to report...? 🤔
        } || {};

        const { reported_uuid, selected_reason, type_report, details, comment_section_id, comment_id } = req.body as {
            reported_uuid: string,
            selected_reason: string,
            type_report: string,
            details: string,
            comment_section_id: string,
            comment_id: string,
        }

        if (!userId) {
            res.status(400).json({ message: 'Tokens not found', status: 'error' });
            return
        }

        if (!reported_uuid) {
            res.status(400).json({ message: "Reported UUID is a required argument that is missing", status: 'error' });
            return
        }

        if (!selected_reason || !REASONS.includes(selected_reason)) {
            res.status(400).json({ message: "Selected reason is a required argument that is missing or not matching any of the reasons", status: 'error' });
            return
        }

        if (!type_report || !["website", "yaply"].includes(type_report)) {
            res.status(400).json({ message: "Report type is a required argument that is missing or not matching any of types", status: 'error' });
            return
        }

        if (details && details.length > 300) {
            res.status(400).json({ message: 'Details length must be less than 300 characters', status: 'error' });
            return
        }

        if (!comment_section_id) {
            res.status(400).json({ message: 'Comment section ID is a required argument that is missing', status: 'error' });
            return
        }

        if (!comment_id || isNaN(Number(comment_id))) {
            res.status(400).json({ message: 'Comment ID is a required argument that is missing', status: 'error' })
        }

        const website_id = comment_section_id.split("$$$<<<>>>...")[0];

        // Validate website_id and comment_section_id
        const website = await prisma.website.findUnique({
            where: { id: website_id },
        });

        if (!website) {
            res.status(404).json({ message: 'Website ID is invalid or does not exist.', status: 'error' });
            return;
        }

        const commentSection = await prisma.commentSection.findUnique({
            where: { id: comment_section_id },
        });

        if (!commentSection) {
            res.status(404).json({ message: 'Comment section ID is invalid or does not exist.', status: 'error' });
            return;
        }

        if (type_report === 'yaply') {
            // Create a new report
            try {
                await prisma.yaplyAdminReports.create({
                    data: {
                        comment_id: Number(comment_id),
                        comment_section_id: comment_section_id,
                        website_id: website_id,
                        user_id: reported_uuid,
                        reported_by_id: userId,
                        report_reason: selected_reason,
                        details: details || "No details provided",
                    },
                });
            } catch (err) {
                res.status(201).json({ message: 'Something went wrong. Please try again later. If this issue persists, contact support.', status: 'error' })
            }
        } else {
            // Create a new report
            try {
                await prisma.reports.create({
                    data: {
                        comment_id: Number(comment_id),
                        comment_section_id: comment_section_id,
                        website_id: website_id,
                        user_id: reported_uuid,
                        reported_by_id: userId,
                        report_reason: selected_reason,
                        details: details || "No details provided",
                    },
                });
            } catch (err) {
                res.status(201).json({ message: 'Something went wrong. Please try again later. If this issue persists, contact support.', status: 'error' })
            }
        }

        res.status(201).json({ message: 'Report created successfully.', status: 'success' });


    } catch (err) {
        console.error('[ERROR]', err);
        res.status(500).json({ message: 'Something went wrong. Please try again later. If this issue persists, contact support.', status: 'error' })
        return;
    }
});

export default router;