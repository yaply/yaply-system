import express from 'express';
import addCommentRouter from './create_website';
import checkWebsiteIdRouter from './check_website_id';
import checkWebsiteUrlRouter from './check_website_url';

const router = express.Router();

router.use('/create_website', addCommentRouter);
router.use('/check_website_id', checkWebsiteIdRouter);
router.use('/check_website_url', checkWebsiteUrlRouter);

export default router;