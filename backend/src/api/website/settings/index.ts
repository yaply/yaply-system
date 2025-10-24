import express from 'express';
import editRouter from './edit';
import fetchRouter from './fetch';
import automodRouter from './automod';
import themeRouter from './theme';
import ruleRouter from './rules';
import fetchPublicRouter from './fetch_public';
const router = express.Router();

router.use('/edit', editRouter);
router.use('/fetch', fetchRouter);
router.use('/automod', automodRouter);
router.use('/theme', themeRouter);
router.use('/rules', ruleRouter);
router.use('/fetch_public', fetchPublicRouter);

export default router;