import { PrismaClient } from '@prisma/client';
import axios from 'axios';
import { Request, Response, Router } from 'express';
import rateLimit from "express-rate-limit";

const prisma = new PrismaClient();
const router = Router();

const rateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
});

router.post('/', rateLimiter, async (req: Request, res: Response) => {
  const { uuid, token, turnstile_token } = req.body;

  if (!uuid || !token || !turnstile_token) {
    res.status(400).json({ message: "Missing required fields (uid or token)." });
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
        response: turnstile_token,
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
    // look up verification entry
    const record = await prisma.emailVerification.findUnique({
      where: { user_id: uuid },
      include: { user: true },
    });

    if (!record) {
      res.status(400).json({ message: "Invalid or unknown verification request." });
      return;
    }

    if (record.has_verified) {
      res.status(400).json({ message: "Email has already been verified." });
      return;
    }

    if (record.token !== token) {
      res.status(400).json({ message: "Invalid verification token." });
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    if (record.verification_limit_expires_on < now) {
      res.status(410).json({ message: "Verification link has expired. Please request a new one." });
      return;
    }

    // verify the user inside a transaction
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.emailVerification.update({
        where: { user_id: uuid },
        data: { has_verified: true },
      });

      return tx.users.update({
        where: { user_id: uuid },
        data: {
          has_verified: true,
          left_comments_before_verification: 0, // optional: no need to track anymore
        },
      });
    });

    res.status(200).json({ message: "Email verified successfully." });
    return;
  } catch (err) {
    console.error("[EMAIL_VERIFICATION_ERROR]", err);
    res.status(500).json({ message: "Internal server error." });
    return;
  }
});

export default router;
