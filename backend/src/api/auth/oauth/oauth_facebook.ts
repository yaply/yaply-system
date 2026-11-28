import { beginOAuth, consumeOAuth } from './state';
import { stageOAuth, saveRegistration } from '../embed';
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
router.get('/', rateLimiter, async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  let state: string;
  try { state = await beginOAuth(req, res, 'facebook'); }
  catch { res.status(400).send('Invalid or expired OAuth request. Please restart login.'); return; }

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
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  const { code } = req.query;

  const stateData = await consumeOAuth(req, res, 'facebook').catch(() => null);
  if (!stateData) { res.status(400).send('Invalid or expired OAuth state. Please restart login.'); return; }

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

    if (!existingOAuth && stateData.link_account) {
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

    if (existingOAuth && stateData.link_account) { res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`); return; }
    if (existingOAuth && existingOAuth.provider !== "facebook") { res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`); return; }
    if (existingOAuth) {
      // User already registered, just issue JWT
      const refreshToken = generateRefreshToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);
      const accessToken = generateAccessToken(existingOAuth.user_id, (existingOAuth as any).user.user_name, (existingOAuth as any).user.user_display_name, (existingOAuth as any).user.user_pfp);

      if (stateData.from === 'embed') {
        if (!stateData.transaction) throw new Error('Missing transaction');
        const ticket = await stageOAuth(stateData.transaction, existingOAuth.user_id);
        res.redirect(`${redirectUrl}/auth/approve?transaction=${stateData.transaction}&ticket=${ticket}`); return;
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
      { expiresIn: '15m', audience: 'yaply-oauth-registration' }
    );

    if (stateData.from === 'embed') {
      if (!stateData.transaction) throw new Error('Missing transaction');
      const ticket = await saveRegistration(stateData.transaction, tempToken);
      res.redirect(`${redirectUrl}/auth/oauth-register?transaction=${stateData.transaction}&ticket=${ticket}`); return;
    }
    res.redirect(`${redirectUrl}/auth/oauth-register?token=${tempToken}&provider=facebook`);
    return;
  } catch (err) {
    console.error('[FACEBOOK OAUTH ERROR]', err);
    res.redirect(`${redirectUrl}/auth/error?message=oauth-failed`);
    return;
  }
});

export default router;
