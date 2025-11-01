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
  FACEBOOK_CLIENT_ID,
  FACEBOOK_CLIENT_SECRET,
  FACEBOOK_REDIRECT_URI,
  ACCESS_TOKEN_SECRET,
  FRONTEND_URL
} = process.env;

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
});

// OAuth Provider -> Facebook
router.get('/', rateLimiter, (req, res) => {
  let state = 'facebook'; // fallback/default

  if (req.query.state) {
    const rawState = Array.isArray(req.query.state)
      ? req.query.state[0]
      : req.query.state;

    if (typeof rawState === 'string') {
      state = rawState; // already encoded JSON string
    }
  }

  const redirectUrl = 'https://www.facebook.com/v12.0/dialog/oauth?' + qs.stringify({
    client_id: FACEBOOK_CLIENT_ID,
    redirect_uri: FACEBOOK_REDIRECT_URI,
    scope: 'email',
    response_type: 'code',
    state: state // Pass state from query or default to 'facebook'
  });

  return res.redirect(redirectUrl);
});

// OAuth Provider -> Facebook Callback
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

  const redirectUrl: string =
    stateData.from === 'landing'
      ? process.env.LANDING_PAGE_URL!
      : stateData.from === 'embed'
        ? process.env.FRONTEND_URL!
        : process.env.LANDING_PAGE_URL!; // fallback  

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

    if (existingOAuth && stateData.link_account) {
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
          provider: "facebook",
          user_id: user.user_id,
          external_id: id,
          email,
        },
      });

      // updated on user oauth_provider set it to facebook
      await prisma.users.update({
        where: { user_id: user.user_id },
        data: { oauth_provider: 'facebook' }
      });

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
      { provider: 'facebook', external_id: id, email, name, picture },
      ACCESS_TOKEN_SECRET as string,
      { expiresIn: '15m' }
    );

    res.redirect(`${redirectUrl}/auth/oauth-register?token=${tempToken}&provider=facebook&roomid=${stateData.roomid}&key=${stateData.key}`);
    return;
  } catch (err) {
    console.error('[FACEBOOK OAUTH ERROR]', err);
    res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`);
    return;
  }
});

export default router;
