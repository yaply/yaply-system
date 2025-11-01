import express from 'express';
import authMiddleware from '../../../middleware/authMiddleware';

const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});


router.post('/', authMiddleware, authLimiter, async (req, res) => {
    const adminkey = req.cookies?.admin_key;
    const ADMIN_KEY = process.env.ADMIN_KEY;

    if (adminkey === ADMIN_KEY) {
        // Set cookie for 2 weeks (in milliseconds)
        res.cookie('admin_key', ADMIN_KEY, {
            maxAge: 14 * 24 * 60 * 60 * 1000, // 2 weeks
            httpOnly: false,
            sameSite: 'strict',
            secure: process.env.NODE_ENV === 'production',
        });
        res.status(200).json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Not authorized' });
    }
});

export default router;
