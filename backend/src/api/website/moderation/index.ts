import express from 'express';
import banUserRouter from './ban';
import unbanUserRouter from './unban';
import banMultipleRouter from './ban_multiple';
import warnRouter from './warn';
import unbanMultiple from './unban_multiple';

const router = express.Router();

router.use('/ban', banUserRouter);
router.use('/unban', unbanUserRouter);
router.use('/ban_multiple', banMultipleRouter);
router.use('/warn', warnRouter);
router.use('/unban_multiple', unbanMultiple);

export default router;