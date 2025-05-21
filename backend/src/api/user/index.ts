import express from 'express';
import meRouter from './me';
import reportRouter from './report';
import infoRouter from './info';
import editRouter from './edit';

const router = express.Router();

router.use('/me', meRouter);
router.use('/report', reportRouter);
router.use('/info', infoRouter);
router.use('/edit', editRouter);

export default router;