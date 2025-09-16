import express from 'express';
import dotenv from 'dotenv';
import deleteRouter from './delete';
import getRouter from './get';
import fetchPreviousWarningsRouter from './fetch_previous_warnings';
dotenv.config();

const router = express.Router();

router.use('/delete', deleteRouter);
router.use('/delete-bulk', deleteRouter);
router.use('/get', getRouter);
router.use('/fetch-previous-warnings', fetchPreviousWarningsRouter);

export default router;