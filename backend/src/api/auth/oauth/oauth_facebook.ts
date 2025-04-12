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
  FACEBOOK_CLIENT_ID,
  FACEBOOK_CLIENT_SECRET,
  FACEBOOK_REDIRECT_URI,
  JWT_SECRET,
  FRONTEND_URL
} = process.env;

// OAuth Provider -> Facebook
router.get('/facebook', (req, res) => {
  const redirectUrl = 'https://www.facebook.com/v12.0/dialog/oauth?' + qs.stringify({
    client_id: FACEBOOK_CLIENT_ID,
    redirect_uri: FACEBOOK_REDIRECT_URI,
    scope: 'email',
    response_type: 'code',
    state: 'facebook'
  });

  return res.redirect(redirectUrl);
});

// OAuth Provider -> Facebook Callback
router.get('/facebook/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    res.status(400).json({ message: 'Missing authorization code.' });
    return;
  }

  try {
    // Exchange code for access token
    const tokenRes = await axios.get('https://graph.facebook.com/v12.0/oauth/access_token', {
      params: {
        client_id: FACEBOOK_CLIENT_ID,
        client_secret: FACEBOOK_CLIENT_SECRET,
        redirect_uri: FACEBOOK_REDIRECT_URI,
        code
      }
    });

    const accessToken = tokenRes.data.access_token;

    // Get user info
    const profileRes = await axios.get('https://graph.facebook.com/me', {
      params: {
        fields: 'id,email,name,picture',
        access_token: accessToken
      }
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
      { provider: 'facebook', external_id: id, email, name, picture },
      JWT_SECRET as string,
      { expiresIn: '15m' }
    );

    res.redirect(`${FRONTEND_URL}/auth/oauth-register?token=${tempToken}`);
    return;
  } catch (err) {
    console.error('[FACEBOOK OAUTH ERROR]', err);
    res.redirect(`${FRONTEND_URL}/auth/error?message=oauth-failed`);
    return;
  }
});

export default router;
