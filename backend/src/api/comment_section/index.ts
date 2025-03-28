import express from 'express';
import addCommentRouter from './verify_section';

const router = express.Router();

router.use('/verify_section', addCommentRouter);

export default router;