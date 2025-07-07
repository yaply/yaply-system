import express, { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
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

const app = express();
const PORT = process.env.PORT || 4000;

console.log('Frontend URL:', process.env.FRONTEND_URL);

const allowedOrigins = [process.env.FRONTEND_URL, "http://localhost:3001"];

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Referer', 'X-Forwarded-For'],
}));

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


app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Yaply API is running! 🚀', status: 'success' });
});

// Run cron job
handleUnbans();
handleDeleteModLogs();

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});