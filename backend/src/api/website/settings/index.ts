import express from 'express';
import editRouter from './edit';
import fetchRouter from './fetch';
import automodRouter from './automod';
import themeRouter from './theme';
const router = express.Router();

router.use('/edit', editRouter);
router.use('/fetch', fetchRouter);
router.use('/automod', automodRouter);
router.use('/theme', themeRouter);

export default router;