import express from 'express';
import upvoteCommentRouter from './upvote';
import downvoteCommentRouter from './downvote';
import paginationRouter from './pagination';

const router = express.Router();

router.use('/upvote', upvoteCommentRouter);
router.use('/downvote', downvoteCommentRouter);
router.use('/pagination', paginationRouter);

export default router;