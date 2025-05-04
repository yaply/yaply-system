import express from 'express';
import banUserRouter from './ban';
import unbanUserRouter from './unban';


const router = express.Router();

router.use('/ban', banUserRouter);
router.use('/unban', unbanUserRouter);

export default router;