import express from 'express';
import dotenv from 'dotenv';
import authRouter from './auth';
dotenv.config();

const router = express.Router();

router.use('/auth', authRouter);

export default router;