import express from 'express';
import axios from 'axios';
import qs from 'querystring';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { generateAccessToken, generateRefreshToken } from '../token';

dotenv.config();
const router = express.Router();
const prisma = new PrismaClient();

const {
  DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET,
  DISCORD_REDIRECT_URI,
  ACCESS_TOKEN_SECRET,
  FRONTEND_URL
} = process.env;

// OAuth Provider -> Discord
router.get('/', (req, res) => {
  const discordUrl = 'https://discord.com/api/oauth2/authorize?' + qs.stringify({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify email',
    prompt: 'consent'
  });

  return res.redirect(discordUrl);
});

// OAuth Provider -> Discord Callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    return res.redirect(`${FRONTEND_URL}/auth/error?message=missing-code`);
  }

  try {
    // Exchange code for token
    const tokenRes = await axios.post(
      'https://discord.com/api/oauth2/token',
      qs.stringify({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        code,
        redirect_uri: DISCORD_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const accessToken = tokenRes.data.access_token;

    // Get user info
    const userRes = await axios.get('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const { id, email, username, avatar } = userRes.data;

    if (!email) {
      return res.redirect(`${FRONTEND_URL}/auth/error?message=email-not-available`);
    }

    // Check if OAuth record exists
    const existingOAuth = await prisma.oAuth.findUnique({
      where: { external_id: id },
      include: { user: true }
    });

    if (existingOAuth) {
      // User already registered, just issue JWT
      const refreshToken = generateRefreshToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);
      const accessToken = generateAccessToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);

      res.cookie('refresh_token', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.cookie('access_token', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 60 * 60 * 1000 // 1 hour
      });

      res.redirect(`${FRONTEND_URL}/auth/success?message=login-success`);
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

    // Same as Google: temp token to /auth/finish
    const tempToken = jwt.sign(
      {
        provider: 'discord',
        external_id: id,
        email,
        name: username,
        picture: avatar
          ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.png`
          : null,
      },
      ACCESS_TOKEN_SECRET as string,
      { expiresIn: '15m' }
    );

    return res.redirect(`${FRONTEND_URL}/auth/oauth-register?token=${tempToken}&provider=discord`);
  } catch (err) {
    console.error('[DISCORD OAUTH ERROR]', err);
    return res.redirect(`${FRONTEND_URL}/auth/error?message=oauth-failed`);
  }
});

export default router;
