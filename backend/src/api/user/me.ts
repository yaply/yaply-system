import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

// Protect this route with the authMiddleware
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { userId, userName, userDisplayName, userPfp, isModerator = false, isBanned, banInfo } = req.user as {
      userId: string;
      userName: string;
      userDisplayName: string | null;
      userPfp: string | null;
      isModerator?: boolean;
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
    });
  } catch (err) {
    console.error('[ERROR]', err);
    res.status(500).json({ message: 'Internal server error.' })
    return;
  }
});

export default router;