import { PrismaClient } from "@prisma/client";
import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import authMiddleware from "../../middleware/authMiddleware";
import { sendEmail } from '../admin/reports/send_email';

const prisma = new PrismaClient();
const router = Router();

// 🔥 Hefty rate limit: max 1 request / 30 mins per user
const resendLimiter = rateLimit({
  windowMs: 30 * 60 * 1000, // 30 mins
  max: 1,
  message: "You can only request a new verification email every 30 minutes.",
  keyGenerator: (req) => req.user?.userId ?? "unknown",
});

router.post("/", authMiddleware, resendLimiter, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;

    // get user + existing verification state
    const user = await prisma.users.findUnique({
      where: { user_id: userId },
      include: {
        emailVerification: true,
      },
    });

    if (!user) {
      res.status(400).json({ message: "User not found." });
      return;
    }

    if (user.has_verified) {
      res.status(400).json({ message: "Your email is already verified." });
      return;
    }

    // generate new token + expiry
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = Math.floor(Date.now() / 1000) + 15 * 60; // 15 mins from now

    if (user.emailVerification) {
      // update existing verification entry
      await prisma.emailVerification.update({
        where: { user_id: userId },
        data: {
          token,
          verification_limit_expires_on: expiresAt,
          has_verified: false,
        },
      });
    } else {
      // create new entry if it doesn't exist
      await prisma.emailVerification.create({
        data: {
          user_id: userId,
          email: user.user_email,
          token,
          verification_limit_expires_on: expiresAt,
        },
      });
    }

    const verificationUrl = `https://yaply.chat/verify-email?uuid=${userId}&token=${token}`;

    await sendEmail(
      user.user_email,
      "Please verify your Yaply account.",
      "email_verification.html",
      verificationUrl
    );

    res.status(200).json({ message: "A new verification email has been sent." });
  } catch (err) {
    console.error("[RESEND_EMAIL_VERIFICATION_ERROR]", err);
    res.status(500).json({ message: "An error occurred while processing your request." });
  }
});

export default router;
