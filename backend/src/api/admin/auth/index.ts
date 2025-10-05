import express from 'express';
import dotenv from 'dotenv';
import authRouter from './auth';
import checkRouter from './check';
dotenv.config();

const router = express.Router();

router.use('/auth', authRouter);
router.use('/verify', checkRouter);

export default router;