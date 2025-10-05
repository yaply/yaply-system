import express from 'express';
import checkRouter from './check';
import getRouter from './get';
import readRouter from './read';

const router = express.Router();

router.use('/get', getRouter);
router.use('/check', checkRouter);
router.use('/read', readRouter);

export default router;