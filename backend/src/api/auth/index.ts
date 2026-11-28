import express from 'express';
import embedRouter from './embed';
import registerRouter from './register';
import loginRouter from './login';
import logoutRouter from './logout';
import refreshRouter from './refresh';
import oauthRouter from './oauth';
import verifyEmailRouter from './verify_email';
import resendEmailVerificationRouter from './resend_verification_email';
import dotenv from 'dotenv';
dotenv.config();

const router = express.Router();

router.use('/embed', embedRouter);
router.use('/register', registerRouter);
router.use('/login', loginRouter);
router.use('/logout', logoutRouter);
router.use('/refresh', refreshRouter);
router.use('/oauth', oauthRouter);
router.use('/verify_email', verifyEmailRouter);
router.use('/resend_verification_email', resendEmailVerificationRouter);

export default router;