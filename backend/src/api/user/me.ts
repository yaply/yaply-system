import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
  try {
    const { userId, userName, userDisplayName, userPfp, isModerator = false, isAdmin = false, isBanned, banInfo } = req.user as {
      userId: string;
      userName: string;
      userDisplayName: string | null;
      userPfp: string | null;
      isModerator?: boolean;
      isAdmin?: boolean;
      isBanned?: boolean;
      banInfo?: {
        reason: string,
        banned_at: string,
        unban_at: string,
        issued_by: {
          user_id: string,
          user_name: string,
          user_display_name: string,
          user_pfp: string,
        }
      };
    } || {};

    if (!userId) {
      res.status(400).json({ error: 'Tokens not found' });
      return
    }

    // select user bio from database
    const userBio = await prisma.users.findUnique({
      where: { user_id: userId },
      select: { user_bio: true },
    });

    // fetch verification-related fields from Users and related EmailVerification
    const verificationData = await prisma.users.findUnique({
      where: { user_id: userId },
      select: {
        has_verified: true,
        left_comments_before_verification: true,
        emailVerification: {
          select: {
            verification_limit_expires_on: true,
          },
        },
      },
    });

    const has_verified: boolean = verificationData?.has_verified ?? true;
    const left_comments_before_verification: number = verificationData?.left_comments_before_verification ?? 3;
    // verification_limit_expires_on is stored as BigInt in the DB; normalize to string or null
    const verification_limit_expires_on: string | null =
      verificationData?.emailVerification?.verification_limit_expires_on != null
        ? verificationData.emailVerification.verification_limit_expires_on.toString()
        : null;

    const referer = req.get("X-Referer");
    let warnings: {
      id: string;
      issued_by: {
        user_display_name: string | null;
      } | null;
      is_automatic: boolean;
      reason: string;
      created_at: string | Date;
    }[] = [];

    if (referer) {
      try {
        const url = new URL(referer);
        const comment_section_id = url.searchParams.get("comment_section_id");

        if (comment_section_id) {
          // Get only the first part before $$$<<<>>>
          const website_id = comment_section_id.split("$$$")[0];

          // Now fetch moderation warnings for this user and website
          warnings = await prisma.moderationHistory.findMany({
            where: {
              user_id: userId,
              website_id: website_id,
              type: "warning",
              is_read_if_warn: false,
            },
            orderBy: {
              created_at: "desc",
            },
            select: {
              id: true,
              issued_by: {
                select: {
                  user_display_name: true,
                }
              },
              is_automatic: true,
              reason: true,
              created_at: true,
            }
          });
        }
      } catch (err) {
        console.error("Error parsing referer or querying warnings:", err);
      }
    }

    // fetch cosmetics as well
    const user = await prisma.users.findUnique({
      where: { user_id: userId },
      select: {
        has_colored_name_effect: true,
        name_color: true,
        glow_color: true,
        glow_enabled: true,
        glow_animation: true,
        enable_name_effect: true,
        avatar_border: true,
      }
    });

    const has_colored_name_effect = user?.has_colored_name_effect || false;
    const name_color = user?.name_color || null;
    const glow_color = user?.glow_color || null;
    const glow_enabled = user?.glow_enabled || false;
    const glow_animation = user?.glow_animation || null;
    const enable_name_effect = user?.enable_name_effect || false;
    const avatar_border = user?.avatar_border || null;


    res.status(200).json({
      userId: userId,
      userName: userName,
      userDisplayName: userDisplayName,
      userPfp: userPfp,
      userBio: userBio?.user_bio || null,
      isModerator: isModerator,
      isBanned: isBanned,
      banInfo: banInfo,
      warnings: warnings || [],
      has_colored_name_effect,
      name_color,
      glow_color,
      glow_enabled,
      glow_animation,
      enable_name_effect,
      avatar_border,
      has_verified,
      left_comments_before_verification,
      verification_limit_expires_on,
    });
  } catch (err) {
    console.error('[ERROR]', err);
    res.status(500).json({ message: 'An error occurred while processing your request.' })
    return;
  }
});

export default router;