import jwt from 'jsonwebtoken';
import { Request, Response, Router } from 'express';
import { generateAccessToken, verifyRefreshToken } from './token';

const router = Router();

router.post('/', (req: Request, res: Response) => {
  const token = req.cookies?.refresh_token;

  if (!token) {
    res.status(401).json({ message: 'Refresh token not found.' });
    return;
  }

  try {
    const payload = verifyRefreshToken(token) as { userId: string, userName: string, userDisplayName: string, userPfp: string };
    const newAccessToken = generateAccessToken(payload.userId, payload.userName, payload.userDisplayName, payload.userPfp);

    res.cookie('access_token', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 1000 // 1 hour
    });

    res.status(200).json({ message: "Successfully fetched new access token." });
  } catch (err) {
    console.error('[REFRESH_TOKEN_ERROR]', err);
    res.status(401).json({ message: 'Invalid refresh token' });
  }
});

export default router;
