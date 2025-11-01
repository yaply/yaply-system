import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import { generateAccessToken, generateRefreshToken } from './token';
import axios from 'axios';

const prisma = new PrismaClient();
const router = Router();

// replace with .env later
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET!;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET!;
const ACCESS_TOKEN_EXPIRES_IN = '30m';
const REFRESH_TOKEN_EXPIRES_IN = '7d';

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
  const { email, password, turnstileToken } = req.body;

  if (!email || !password) {
    res.status(400).json({ message: 'Email and password are required.' });
    return;
  }

  if (!turnstileToken) {
    res.status(400).json({ message: "Missing anti-bot verification token. Try refreshing your browser." });
    return;
  }

  // verify with Cloudflare
  const secret = process.env.TURNSTILE_SECRET_KEY!;
  const url = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

  try {
    const { data } = await axios.post(
      url,
      new URLSearchParams({
        secret,
        response: turnstileToken,
      })
    );

    if (!data.success) {
      res.status(400).json({ message: "Anti-bot verification failed. Please try refreshing your browser." });
      return;
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Anti-bot verification failed. Please try refreshing your browser." });
    return;
  }  

  try {
    const user = await prisma.users.findUnique({ where: { user_email: email } });

    if (!user || !user.user_password) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, user.user_password);
    if (!passwordMatch) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const accessToken = generateAccessToken(user.user_id, user.user_name, user.user_display_name, user.user_pfp);
    const refreshToken = generateRefreshToken(user.user_id, user.user_name, user.user_display_name, user.user_pfp)

    const authSource = req.headers['x-auth-source'];

    if (authSource === 'embed') {
      res.status(200).json({
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          user_id: user.user_id,
          user_name: user.user_name,
          user_display_name: user.user_display_name,
          user_pfp: user.user_pfp,
          user_email: user.user_email,
        }
      });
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
      maxAge: 6 * 60 * 60 * 1000 //6 hours
    });

    res.status(200).json({
      user: {
        user_id: user.user_id,
        user_name: user.user_name,
        user_display_name: user.user_display_name,
        user_pfp: user.user_pfp,
        user_email: user.user_email,
      }
    });
    return;
  } catch (err) {
    console.error('[LOGIN_ERROR]', err);
    res.status(500).json({ message: 'Internal server error.' });
    return;
  }
});

export default router;