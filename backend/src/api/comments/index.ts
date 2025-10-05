import express from 'express';
import addCommentRouter from './add_comment';
import getCommentsRouter from './get_comments';
import editCommentRouter from './edit_comment';
import deleteCommentRouter from './delete_comment';
import pinCommentRouter from './pin_comment';

const router = express.Router();

router.use('/add_comment', addCommentRouter);
router.use('/get_comments', getCommentsRouter);
router.use('/edit_comment', editCommentRouter);
router.use('/delete_comment', deleteCommentRouter);
router.use('/pin_comment', pinCommentRouter);

export default router;