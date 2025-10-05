import express from 'express';
import meRouter from './me';
import reportRouter from './report';
import infoRouter from './info';
import editRouter from './edit';
import bioRouter from './bio';
import accountPageRouter from './account_page';
import deleteRouter from './delete';
import notificationsRouter from './notifications';
import readWarnRouter from './read_warn';
import checkCosmeticsRouter from './check_cosmetics';

const router = express.Router();

router.use('/me', meRouter);
router.use('/report', reportRouter);
router.use('/info', infoRouter);
router.use('/edit', editRouter);
router.use('/bio', bioRouter);
router.use('/account_page', accountPageRouter);
router.use('/delete', deleteRouter);
router.use('/notifications', notificationsRouter);
router.use('/read_warn', readWarnRouter);
router.use('/check_cosmetics', checkCosmeticsRouter);

export default router;