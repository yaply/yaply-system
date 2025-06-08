import express from 'express';
import fetchCommentsRouter from './fetch_comments';

const router = express.Router();

router.use('/fetch_comments', fetchCommentsRouter);

export default router;