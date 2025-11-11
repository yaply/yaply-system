import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { generateAccessToken, generateRefreshToken } from '../token';
import { uploadToR2__link } from '../../helper';

import dotenv from 'dotenv';
import axios from 'axios';
dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

const {
  ACCESS_TOKEN_SECRET,
} = process.env;


import rateLimit from "express-rate-limit";
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req, res) => {
  const { token, turnstileToken } = req.body;
  let { display_name, password } = req.body;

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
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET as string) as any;

    let { provider, external_id, email, name, picture } = decoded;

    // Verify username
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/; // Alphanumeric and underscores, 3-20 characters
    if (!usernameRegex.test(name)) {
      // If user's name is not valid, set it to a randomly generated one.
      name = `user_${Math.random().toString(36).substring(2, 15)}`;
    }

    // Verify email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // Basic email format
    if (!emailRegex.test(email)) {
      res.status(400).json({ message: 'Error during 0Auth validation: Invalid email format.' });
      return;
    }

    // Verify display name
    const displayNameRegex = /^[a-zA-Z0-9_ ]{3,20}$/; // Alphanumeric, spaces and underscores, 3-20 characters
    if (display_name && !displayNameRegex.test(display_name)) {
      display_name = name; // If display name is invalid, set it to the user's name.
    }

    // Verify password
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&^#()_+\-={}[\]|\\:;"'<>,./~`]{8,100}$/; // At least 8 characters, at least one letter and one number, max 100
    if (!passwordRegex.test(password)) {
      res.status(400).json({ message: 'Error during 0Auth validation: Password must be at least 8 characters long, less than 100, and contain at least one letter and one number.' });
      return;
    }


    // Hash password if provided
    const hashedPassword = password
      ? await bcrypt.hash(password, 10)
      : undefined;

    // Use the uploadToImgBB function to upload the user's avatar (it takes a File as an argument)
    // it returns a URL. Replace picture with the returned URL
    if (picture) {
      try {
        const uploadedPictureUrl = await uploadToR2__link(picture);
        picture = uploadedPictureUrl;
      } catch (uploadError) {
        console.error('[IMAGE UPLOAD ERROR]', uploadError);
        res.status(500).json({ message: 'Error uploading profile picture.' });
        return;
      }
    }

    // Create user
    const newUser = await prisma.users.create({
      data: {
        user_id: crypto.randomUUID(),
        user_email: email,
        user_name: "yaply_" + email.split('@')[0] + "_" + Buffer.from(Date.now().toString()).toString('base64').replace(/=+$/, ""), // default username with timestamp in base64
        user_display_name: display_name || name,
        user_pfp: picture,
        user_password: hashedPassword,
        oauth_provider: provider,
        user_bio: "I am a very cool person.",
        user_comments: 0,
      },
    });

    // Create OAuth record
    await prisma.oAuth.create({
      data: {
        provider,
        user_id: newUser.user_id,
        external_id,
        email,
      },
    });

    const refreshToken = generateRefreshToken(newUser.user_id, newUser.user_name, newUser.user_display_name, newUser.user_pfp);
    const accessToken = generateAccessToken(newUser.user_id, newUser.user_name, newUser.user_display_name, newUser.user_pfp);

    const authSource = req.headers['x-auth-source'];

    if (authSource === 'embed') {
      res.status(201).json({
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: newUser.user_id,
          username: newUser.user_name,
          displayName: newUser.user_display_name,
          email: newUser.user_email,
          pfp: newUser.user_pfp,
        },
        message: 'User registered successfully.'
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
      maxAge: 6 * 60 * 60 * 1000 // 6 hours
    });

    res.status(201).json({
      user: {
        id: newUser.user_id,
        username: newUser.user_name,
        displayName: newUser.user_display_name,
        email: newUser.user_email,
        pfp: newUser.user_pfp,
      },
      message: 'User registered successfully.'
    });
    return;
  } catch (err) {
    console.error('[OAUTH FINISH ERROR]', err);
    res.status(400).json({ message: 'Invalid or expired token.' });
    return;
  }
});


export default router;
