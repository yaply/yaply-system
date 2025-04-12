import express from 'express';

import finishRouter from './finish';
import discordRouter from './oauth_discord';
import googleRouter from './oauth_google';

import dotenv from 'dotenv';
dotenv.config();

const router = express.Router();

router.use('/finish', finishRouter);
router.use('/discord', discordRouter);
router.use('/google', googleRouter);

export default router;