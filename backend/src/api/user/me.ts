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

    res.status(200).json({
      userId: userId,
      userName: userName,
      userDisplayName: userDisplayName,
      userPfp: userPfp,
      userBio: userBio?.user_bio || null,
      isModerator: isModerator,
      isBanned: isBanned,
      banInfo: banInfo,
    });
  } catch (err) {
    console.error('[ERROR]', err);
    res.status(500).json({ message: 'Internal server error.' })
    return;
  }
});

export default router;