import { Request, Response, Router } from 'express';

const router = Router();

router.post('/', (req: Request, res: Response) => {
  res.clearCookie('refresh_token', {
    httpOnly: true,
    secure: true,
    sameSite: 'none'
  });

  res.clearCookie('access_token', {
    httpOnly: true,
    secure: true,
    sameSite: 'none'
  });

  res.status(200).json({ message: 'Logged out successfully.' });
});

export default router;