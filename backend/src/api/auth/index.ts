import express from 'express';
import registerRouter from './register';
import loginRouter from './login';
import logoutRouter from './logout';
import refreshRouter from './refresh';
import oauthRouter from './oauth';
import setCookiesRouter from './set-cookies';
import dotenv from 'dotenv';
dotenv.config();

const router = express.Router();

router.use('/register', registerRouter);
router.use('/login', loginRouter);
router.use('/logout', logoutRouter);
router.use('/refresh', refreshRouter);
router.use('/oauth', oauthRouter);
router.use('/set-cookies', setCookiesRouter);

export default router;