import { completeEmbed, pendingEmbed, isEmbedOrigin } from './embed';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import { generateAccessToken, generateRefreshToken } from './token';
import axios from 'axios';

const prisma = new PrismaClient();
const router = Router();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
  const { email, password, turnstileToken } = req.body;

  const embedId = req.body.embedTransaction;
  if (req.headers['x-auth-source'] === 'embed' || embedId !== undefined) {
    if (!isEmbedOrigin(req) || !(await pendingEmbed(embedId).catch(() => null))) {
      res.status(400).json({ message: 'Invalid or expired authentication transaction.' }); return;
    }
  }
  res.set('Cache-Control', 'no-store');

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    res.status(400).json({ message: 'Email and password are required.' });
    return;
  }

  if (typeof turnstileToken !== "string" || !turnstileToken) {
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
      }), { timeout: 10000 }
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


    if (embedId !== undefined) {
      if (!await completeEmbed(embedId, user.user_id)) { res.status(409).json({ message: 'Authentication transaction expired.' }); return; }
      res.status(200).json({ completed: true }); return;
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
    res.status(500).json({ message: 'An error occurred while processing your request.' });
    return;
  }
});

export default router;