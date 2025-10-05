import express from 'express';
import editRouter from './edit';
import fetchRouter from './fetch';

const router = express.Router();

router.use('/edit', editRouter);
router.use('/fetch', fetchRouter);

export default router;