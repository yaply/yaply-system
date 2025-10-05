import express from 'express';
import fetchBansRouter from './fetch_bans';

const router = express.Router();

router.use('/fetch_bans', fetchBansRouter);

export default router;