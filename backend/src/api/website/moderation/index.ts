import express from 'express';
import banUserRouter from './ban';
import unbanUserRouter from './unban';
import banMultipleRouter from './ban_multiple';

const router = express.Router();

router.use('/ban', banUserRouter);
router.use('/unban', unbanUserRouter);
router.use('/ban_multiple', banMultipleRouter);

export default router;