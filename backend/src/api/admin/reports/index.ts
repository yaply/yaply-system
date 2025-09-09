import express from 'express';
import dotenv from 'dotenv';
import deleteRouter from './delete';
import getRouter from './get';
dotenv.config();

const router = express.Router();

router.use('/delete', deleteRouter);
router.use('/get', getRouter);

export default router;