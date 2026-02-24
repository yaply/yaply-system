import express from 'express';

const router = express.Router();

// This endpoint receives tokens from the frontend and sets them as httpOnly cookies
router.post('/', async (req, res) => {
  const { refresh_token, access_token } = req.body;

  if (!refresh_token || !access_token) {
    console.error('[SET COOKIES] Missing tokens in request');
    res.status(400).json({ message: 'Missing tokens' });
    return;
  }

  try {
    const isProduction = process.env.NODE_ENV === 'production';

    const cookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' as const : 'lax' as const,
      domain: isProduction ? '.yaply.chat' : undefined
    };

    res.cookie('refresh_token', refresh_token, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.cookie('access_token', access_token, {
      ...cookieOptions,
      maxAge: 6 * 60 * 60 * 1000, // 6 hours
    });

    res.status(200).json({ message: 'Cookies set successfully' });
  } catch (error) {
    console.error('[SET COOKIES] Failed to set cookies:', error);
    res.status(500).json({ message: 'An error occurred while processing your request.' });
  }
});

export default router;
