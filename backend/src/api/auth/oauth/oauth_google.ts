import express from 'express';
import axios from 'axios';
import qs from 'querystring';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { generateAccessToken, generateRefreshToken } from '../token';

const router = express.Router();
const prisma = new PrismaClient();

import dotenv from 'dotenv';
dotenv.config();

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
  ACCESS_TOKEN_SECRET,
  FRONTEND_URL
} = process.env;

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
});

// OAuth Provider -> Google
router.get('/', rateLimiter, (req, res) => {
  let state = 'google'; // fallback/default

  if (req.query.state) {
    const rawState = Array.isArray(req.query.state)
      ? req.query.state[0]
      : req.query.state;

    if (typeof rawState === 'string') {
      state = rawState; // already encoded JSON string
    }
  }

  console.log("signing in with google");
  console.log("state", state);

  const redirectUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + qs.stringify({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state: state,
  });

  return res.redirect(redirectUrl);
});

// OAuth Provider -> Google Callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;

  const stateParam = req.query.state;
  let stateData: { from?: string, link_account?: string, roomid?: string, key?: string } = {};

  if (stateParam && typeof stateParam === 'string') {
    try {
      stateData = JSON.parse(decodeURIComponent(stateParam));
    } catch (err) {
      console.error('Failed to parse state param:', err);
    }
  }

  console.log("callback on google, state data below");

  console.log(stateData);

  const redirectUrl: string =
    stateData.from === 'landing'
      ? process.env.LANDING_PAGE_URL!
      : stateData.from === 'embed'
        ? process.env.FRONTEND_URL!
        : process.env.LANDING_PAGE_URL!; // fallback

  console.log(redirectUrl);

  if (!code || typeof code !== 'string') {
    if (stateData.from === "landing") {
      res.redirect(`${redirectUrl}/login`)
      return;
    } else {
      res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`);
      return;
    }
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

    console.log("existing oauth", existingOAuth);

    if (!existingOAuth && stateData.link_account) {
      console.log("linking account to existing user");
      // Link account to existing user
      const user = await prisma.users.findUnique({
        where: { user_email: stateData.link_account }
      });

      if (!user) {
        res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`);
        return;
      }

      await prisma.oAuth.create({
        data: {
          provider: "google",
          user_id: user.user_id,
          external_id: id,
          email,
        },
      });

      // updated on user oauth_provider set it to google
      await prisma.users.update({
        where: { user_id: user.user_id },
        data: { oauth_provider: 'google' }
      });

      console.log("linked successfully");
      res.redirect(`${redirectUrl}/auth/success?message=account-linked`);
      return;
    }

    if (existingOAuth) {
      // User already registered, just issue JWT
      const refreshToken = generateRefreshToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);
      const accessToken = generateAccessToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);

      if (stateData.from === 'embed') {
        res.redirect(`${redirectUrl}/auth/success?message=login-success&access_token=${accessToken}&refresh_token=${refreshToken}&roomid=${stateData.roomid}&key=${stateData.key}`);
        return;
      }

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
        maxAge: 6 * 60 * 60 * 1000 // 6 hours
      });

      res.redirect(`${redirectUrl}/auth/success?message=login-success`);
      return;
    }

    // Check if a user with that email already exists
    const emailTaken = await prisma.users.findUnique({
      where: { user_email: email }
    });

    if (emailTaken) {
      res.redirect(`${redirectUrl}/auth/error?message=email-taken`);
      return;
    }

    // Pass data to frontend to finish registration
    const tempToken = jwt.sign(
      { provider: 'google', external_id: id, email, name, picture },
      ACCESS_TOKEN_SECRET as string,
      { expiresIn: '15m' }
    );

    res.redirect(`${redirectUrl}/auth/oauth-register?token=${tempToken}&provider=google&roomid=${stateData.roomid}&key=${stateData.key}`);
    return;
  } catch (err) {
    console.error('[GOOGLE OAUTH ERROR]', err);
    res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`);
    return;
  }
});

export default router;
