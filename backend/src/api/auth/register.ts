import { completeEmbed, EmbedRegistrationConflict, pendingEmbed, isEmbedOrigin } from './embed';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import { generateAccessToken, generateRefreshToken } from './token';
import axios from 'axios';
import * as crypto_token from "crypto";
import { sendEmail } from '../admin/reports/send_email';

const prisma = new PrismaClient();
const router = Router();

import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
  const { email, password, username, displayName, turnstileToken } = req.body;

  const embedId = req.body.embedTransaction;
  if (req.headers['x-auth-source'] === 'embed' || embedId !== undefined) {
    if (!isEmbedOrigin(req) || !(await pendingEmbed(embedId).catch(() => null))) {
      res.status(400).json({ message: 'Invalid or expired authentication transaction.' }); return;
    }
  }
  res.set('Cache-Control', 'no-store');

  // Basic validation
  if (typeof email !== "string" || typeof password !== "string" || typeof username !== "string" || !email || !password || !username || (displayName !== undefined && typeof displayName !== "string")) {
    res.status(400).json({ message: 'Missing required fields.' });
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

  // Verify username
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/; // Alphanumeric and underscores, 3-20 characters
  if (!usernameRegex.test(username)) {
    res.status(400).json({ message: 'Invalid username format.' });
    return;
  }

  if (username in ["admin", "yaply", "owner", "create", "support", "team", "help", "modmail", "mod", "mods", "team", "yaplyteam", "yaplysupport", "yaplyhelp"]) {
    res.status(400).json({ message: 'Sorry, the username you entered is reserved. Choose another one. ' });
    return;
  }

  // Verify email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // Basic email format
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: 'Invalid email format.' });
    return;
  }

  // Verify display name
  const displayNameRegex = /^[a-zA-Z0-9_ ]{3,20}$/; // Alphanumeric, spaces and underscores, 3-20 characters
  if (displayName && !displayNameRegex.test(displayName)) {
    res.status(400).json({ message: 'Invalid display name format.' });
    return;
  }

  // Verify password
  const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*(),.?":{}|<>_\-]{8,100}$/; // At least 8 characters, at least one letter and one number, max 100
  if (!passwordRegex.test(password)) {
    res.status(400).json({ message: 'Password must be at least 8 characters long, less than 100, and contain at least one letter and one number.' });
    return;
  }

  try {
    // Check if email or username already exists
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [{ user_email: email }, { user_name: username }]
      }
    });

    if (existingUser) {
      res.status(409).json({ message: 'Email or username already taken.' });
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create the user
    const userId = crypto.randomUUID(); // Generate a UUID for user_id
    const expiresAt = Math.floor(Date.now() / 1000) + (48 * (60 * 60)); // 2 days from now
    const token = crypto_token.randomBytes(32).toString('hex'); // 64-char token

    // THIS IS TO BE BROUGHT BACK AFTER EMAIL IS FIXED
    /*const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          user_id: userId,
          user_email: email,
          user_name: username,
          user_display_name: displayName || username,
          user_password: hashedPassword,
          user_bio: "I am a very cool person.",
          user_comments: 0,
          user_pfp: null,
          has_verified: false,
          left_comments_before_verification: 3,
        }
      });

      await tx.emailVerification.create({
        data: {
          user_id: userId,
          email,
          verification_limit_expires_on: expiresAt,
          token: token,
        }
      });

      return user;
    });

    sendEmail(email, "Please verify your Yaply account.", "email_verification.html", "https://yaply.net/verify-email?uuid=" + userId + "&token=" + token);*/

    const newUser = await prisma.$transaction(async tx => {
      const user = await tx.users.create({
        data: {
          user_id: userId,
          user_email: email,
          user_name: username,
          user_display_name: displayName || username,
          user_password: hashedPassword,
          user_bio: "I am a very cool person.",
          user_comments: 0,
          user_pfp: null,

          // Temporarily auto-verify new users
          has_verified: true,
          left_comments_before_verification: 100000,
        }
      });

      if (embedId !== undefined && !await completeEmbed(embedId, user.user_id, tx)) {
        throw new EmbedRegistrationConflict();
      }

      return user;
    });

    if (embedId !== undefined) {
      res.status(200).json({ completed: true });
      return;
    }

    const accessToken = generateAccessToken(userId, username, newUser.user_display_name, newUser.user_pfp);
    const refreshToken = generateRefreshToken(userId, username, newUser.user_display_name, newUser.user_pfp);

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

    res.status(201).json({ message: 'User registered successfully.' });
    return;
  } catch (err) {
    if (err instanceof EmbedRegistrationConflict) {
      res.status(409).json({ message: err.message });
      return;
    }
    console.error('[REGISTER_ERROR]', err);
    res.status(500).json({ message: 'An error occurred while processing your request.' });
    return;
  }
});


export default router;