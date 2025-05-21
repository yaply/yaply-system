import express from 'express';
import verifySectionRouter from './verify_section';
import lockSectionRouter from './lock';

const router = express.Router();

router.use('/verify_section', verifySectionRouter);
router.use('/lock', lockSectionRouter);

export default router;