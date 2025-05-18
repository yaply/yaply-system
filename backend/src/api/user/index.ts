import express from 'express';
import meRouter from './me';
import reportRouter from './report';
import infoRouter from './info';

const router = express.Router();

router.use('/me', meRouter);
router.use('/report', reportRouter);
router.use('/info', infoRouter);

export default router;