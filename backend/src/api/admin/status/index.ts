import express from 'express';
import addNewRouter from './add_new';
import addNewUpdateRouter from './add_update';
import getRouter from './get';
import dotenv from 'dotenv';
dotenv.config();

const router = express.Router();

router.use('/add_new', addNewRouter);
router.use('/add_update', addNewUpdateRouter);
router.use('/get', getRouter);

export default router;