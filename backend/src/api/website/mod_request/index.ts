import express from 'express';
import fetchInvitesRouter from './fetch_invites';
import inviteRouter from './invite';
import respondInviteRouter from './respond_invite';

const router = express.Router();

router.use('/fetch_invites', fetchInvitesRouter);
router.use('/invite', inviteRouter);
router.use('/respond_invite', respondInviteRouter);

export default router;