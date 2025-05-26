import express from 'express';
import meRouter from './me';
import reportRouter from './report';
import infoRouter from './info';
import editRouter from './edit';
import bioRouter from './bio';
import accountPageRouter from './account_page';

const router = express.Router();

router.use('/me', meRouter);
router.use('/report', reportRouter);
router.use('/info', infoRouter);
router.use('/edit', editRouter);
router.use('/bio', bioRouter);
router.use('/account_page', accountPageRouter);

export default router;