import express from 'express';
import axios from 'axios';
import qs from 'querystring';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

import dotenv from 'dotenv';
dotenv.config();

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
  JWT_SECRET,
  FRONTEND_URL
} = process.env;

// OAuth Provider -> Google
router.get('/', (req, res) => {
  const redirectUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + qs.stringify({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
  });

  return res.redirect(redirectUrl);
});

// OAuth Provider -> Google Callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    res.status(400).json({ message: 'Missing authorization code.' });
    return;
  }

  try {
    // Exchange code for access token
    const tokenRes = await axios.post('https://oauth2.googleapis.com/token', qs.stringify({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: GOOGLE_REDIRECT_URI,
      grant_type: 'authorization_code',
    }), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const accessToken = tokenRes.data.access_token;

    // Get user info
    const profileRes = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const { id, email, name, picture } = profileRes.data;

    // Check if OAuth record exists
    const existingOAuth = await prisma.oAuth.findUnique({
      where: { external_id: id },
      include: { user: true }
    });

    if (existingOAuth) {
      // User already registered, just issue JWT
      const token = jwt.sign(
        { userId: existingOAuth.user.user_id },
        JWT_SECRET as string,
        { expiresIn: '7d' }
      );
      res.redirect(`${FRONTEND_URL}/auth/success?token=${token}`);
      return;
    }

    // Check if a user with that email already exists
    const emailTaken = await prisma.users.findUnique({
      where: { user_email: email }
    });

    if (emailTaken) {
      res.redirect(`${FRONTEND_URL}/auth/error?message=email-taken`);
      return;
    }

    // Pass data to frontend to finish registration
    const tempToken = jwt.sign(
      { provider: 'google', external_id: id, email, name, picture },
      JWT_SECRET as string,
      { expiresIn: '15m' }
    );

    res.redirect(`${FRONTEND_URL}/auth/oauth-register?token=${tempToken}`);
    return;
  } catch (err) {
    console.error('[GOOGLE OAUTH ERROR]', err);
    res.redirect(`${FRONTEND_URL}/auth/error?message=oauth-failed`);
    return;
  }
});

export default router;
