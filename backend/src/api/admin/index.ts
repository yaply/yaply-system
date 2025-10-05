import express from 'express';
import dotenv from 'dotenv';
import authRouter from './auth';
import reportsRouter from './reports';
import statusRouter from './status';
dotenv.config();

const router = express.Router();

router.use('/auth', authRouter);
router.use('/reports', reportsRouter);
router.use('/status', statusRouter);

export default router;