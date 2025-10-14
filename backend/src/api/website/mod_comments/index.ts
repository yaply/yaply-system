import express from 'express';
import fetchCommentsRouter from './fetch_comments';
import fetchOtherCommentsRouter from './fetch_other_comments';
import fetchModHistoryRouter from './fetch_mod_history';
import approveRouter from './approve';
import deleteRouter from './delete';
import fetchCommentContextRouter from './fetch_comment_context';

const router = express.Router();

router.use('/fetch_comments', fetchCommentsRouter);
router.use('/fetch_other_comments', fetchOtherCommentsRouter);
router.use('/fetch_mod_history', fetchModHistoryRouter);
router.use('/approve', approveRouter);
router.use('/delete', deleteRouter);
router.use('/fetch_comment_context', fetchCommentContextRouter);

export default router;