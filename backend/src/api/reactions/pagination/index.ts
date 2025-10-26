import express from 'express';
import fetchRouter from './fetch';

const router = express.Router();

router.use('/fetch', fetchRouter);

export default router;