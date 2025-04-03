import express from 'express';
import upvoteCommentRouter from './upvote';
import downvoteCommentRouter from './downvote';

const router = express.Router();

router.use('/upvote', upvoteCommentRouter);
router.use('/downvote', downvoteCommentRouter);

export default router;