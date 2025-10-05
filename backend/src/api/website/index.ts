import express from 'express';
import addCommentRouter from './create_website';
import checkWebsiteIdRouter from './check_website_id';
import checkWebsiteUrlRouter from './check_website_url';
import addModeratorRouter from './add_moderator';
import removeModeratorRouter from './remove_moderator';
import moderationRouters from './moderation/index';
import listModeratorsRouter from './list_moderators';
import searchModeratorsRouter from './search_moderators';
import checkOwnerRouter from './check_owner';
import dataRouter from './data';
import listRouter from './list';
import leaveModeratorPositionRouter from './leave_moderator_position';
import modRequestRouter from './mod_request';
import modCommentsRouter from './mod_comments';
import settingsRouter from './settings';
import analyticsRouter from './analytics';

const router = express.Router();

router.use('/create_website', addCommentRouter);
router.use('/check_website_id', checkWebsiteIdRouter);
router.use('/check_website_url', checkWebsiteUrlRouter);
router.use('/add_moderator', addModeratorRouter);
router.use('/remove_moderator', removeModeratorRouter);
router.use('/moderation', moderationRouters);
router.use('/list_moderators', listModeratorsRouter);
router.use('/search_moderators', searchModeratorsRouter);
router.use('/check_owner', checkOwnerRouter);
router.use('/data', dataRouter);
router.use('/list', listRouter);
router.use('/leave_moderator_position', leaveModeratorPositionRouter);
router.use('/mod_request', modRequestRouter);
router.use('/mod_comments', modCommentsRouter);
router.use('/settings', settingsRouter);
router.use('/analytics', analyticsRouter);

export default router;