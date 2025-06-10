import express from 'express';
import banUserRouter from './ban';
import unbanUserRouter from './unban';
import banMultipleRouter from './ban_multiple';
import warnRouter from './warn';

const router = express.Router();

router.use('/ban', banUserRouter);
router.use('/unban', unbanUserRouter);
router.use('/ban_multiple', banMultipleRouter);
router.use('/warn', warnRouter);

export default router;