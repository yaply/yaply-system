import { Request, Response, Router } from 'express';
import { generateAccessToken, verifyRefreshToken } from './token';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
  res.set('Cache-Control', 'no-store');
  let token = null;
  let authSource = 'cookie';

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
    authSource = 'bearer';
  } else {
    token = req.cookies?.refresh_token;
  }

  if (!token) {
    res.status(401).json({ message: 'Refresh token not found.' });
    return;
  }

  try {
    const payload = verifyRefreshToken(token) as { userId: string, userName: string, userDisplayName: string, userPfp: string; scope?: "embed" };

    const user = await prisma.users.findUnique({
      where: { user_id: payload.userId },
      select: { user_name: true, user_display_name: true, user_pfp: true }
    });

    if (!user) {
      throw new Error('User not found');
    }

    payload.userName = user.user_name;
    payload.userDisplayName = user.user_display_name || "";
    payload.userPfp = user.user_pfp || "";

    if (payload.scope === "embed" && authSource !== "bearer") { res.sendStatus(401); return; }
    const newAccessToken = generateAccessToken(payload.userId, payload.userName, payload.userDisplayName, payload.userPfp, payload.scope === "embed" ? "embed" : undefined);

    if (authSource === 'bearer') {
      res.status(200).json({
        message: "Successfully fetched new access token.",
        access_token: newAccessToken
      });
      return;
    }

    res.cookie('access_token', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 6 * 60 * 60 * 1000 // 6 hours
    });

    res.status(200).json({ message: "Successfully fetched new access token." });
  } catch (err) {
    console.error('[REFRESH_TOKEN_ERROR]', err);
    res.status(401).json({ message: 'Invalid refresh token.' });
  }
});

export default router;
