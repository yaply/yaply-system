import express from 'express';
import fetchCommentsRouter from './fetch_comments';
import fetchOtherCommentsRouter from './fetch_other_comments';
import fetchModHistoryRouter from './fetch_mod_history';

const router = express.Router();

router.use('/fetch_comments', fetchCommentsRouter);
router.use('/fetch_other_comments', fetchOtherCommentsRouter);
router.use('/fetch_mod_history', fetchModHistoryRouter);

export default router;