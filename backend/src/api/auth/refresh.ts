import jwt from 'jsonwebtoken';
import { Request, Response, Router } from 'express';
import { generateAccessToken, verifyRefreshToken } from './token';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

router.post('/', async (req: Request, res: Response) => {
  const token = req.cookies?.refresh_token;

  if (!token) {
    res.status(401).json({ message: 'Refresh token not found.' });
    return;
  }

  try {
    const payload = verifyRefreshToken(token) as { userId: string, userName: string, userDisplayName: string, userPfp: string };

    // Fetch updated user details from the database
    const user = await prisma.users.findUnique({
      where: { user_id: payload.userId },
      select: { user_name: true, user_display_name: true, user_pfp: true }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Update the payload with the latest user details
    payload.userName = user.user_name;
    payload.userDisplayName = user.user_display_name || "";
    payload.userPfp = user.user_pfp || "";

    const newAccessToken = generateAccessToken(payload.userId, payload.userName, payload.userDisplayName, payload.userPfp);

    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('access_token', newAccessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 60 * 60 * 1000, // 1 hour,
      domain: isProduction ? '.yaply.chat' : undefined
    });

    res.status(200).json({ message: "Successfully fetched new access token." });
  } catch (err) {
    console.error('[REFRESH_TOKEN_ERROR]', err);
    res.status(401).json({ message: 'Invalid refresh token' });
  }
});

export default router;
