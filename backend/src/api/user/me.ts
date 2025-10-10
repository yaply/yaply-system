import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

// Protect this route with the authMiddleware
router.post('/', authMiddleware, async (req: Request, res: Response) => {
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
      }
    });

    const has_colored_name_effect = user?.has_colored_name_effect || false;
    const name_color = user?.name_color || null;
    const glow_color = user?.glow_color || null;
    const glow_enabled = user?.glow_enabled || false;
    const glow_animation = user?.glow_animation || null;
    const enable_name_effect = user?.enable_name_effect || false;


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
    });
  } catch (err) {
    console.error('[ERROR]', err);
    res.status(500).json({ message: 'Internal server error.' })
    return;
  }
});

export default router;