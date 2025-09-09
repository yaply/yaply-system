import express, { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { } from '../types/express/types';
import dotenv from 'dotenv';
import handleUnbans from "./cron/handleUnbans";
dotenv.config();

// Importing routers
import commentsRouter from './api/comments';
import commentSectionRouter from './api/comment_section';
import websiteRouter from './api/website';
import userRouter from './api/user';
import reactionsRouter from './api/reactions';
import authRouter from './api/auth';
import handleDeleteModLogs from './cron/handleDeleteModLogs';
import adminRouter from './api/admin';

const app = express();
const PORT = process.env.PORT || 4000;

app.use((req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    console.log("Origin:", origin);

    if (origin) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Access-Control-Allow-Credentials', 'true');
        res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Content-Type, X-Referer, X-Forwarded-For');
    }

    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
        return;
    }

    next();
});

console.log('Frontend URL:', process.env.FRONTEND_URL);

app.get('/test-cors', (req, res) => {
    res.json({ message: 'CORS test successful' });
});

const allowedOrigins = [process.env.FRONTEND_URL, "http://localhost:3001"];

app.use(cookieParser());

// Middleware to parse JSON bodies
app.use(express.json());

// Adding routers to the API
app.use('/api/comments', commentsRouter);
app.use('/api/comment_section', commentSectionRouter);
app.use('/api/website', websiteRouter);
app.use('/api/user', userRouter);
app.use('/api/reactions', reactionsRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);


app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Yaply API is running! 🚀', status: 'success' });
});

// Run cron job
handleUnbans();
handleDeleteModLogs();

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});