import express from 'express';
import addCommentRouter from './add_comment';

const router = express.Router();

router.use('/add_comment', addCommentRouter);

export default router;