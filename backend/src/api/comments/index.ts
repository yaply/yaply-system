import express from 'express';
import addCommentRouter from './add_comment';
import getCommentsRouter from './get_comments';

const router = express.Router();

router.use('/add_comment', addCommentRouter);
router.use('/get_comments', getCommentsRouter);

export default router;