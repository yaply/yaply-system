import express from 'express';
import meRouter from './me';
import reportRouter from './report';

const router = express.Router();

router.use('/me', meRouter);
router.use('/report', reportRouter);

export default router;