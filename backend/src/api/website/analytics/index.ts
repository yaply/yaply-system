import express from 'express';
import fetchAnalyticsRouter from './fetch';

const router = express.Router();

router.use('/fetch', fetchAnalyticsRouter);

export default router;