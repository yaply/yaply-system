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

const app = express();
const PORT = process.env.PORT || 4000;

console.log('Frontend URL:', process.env.FRONTEND_URL);

app.use(cors({
    origin: "http://localhost:3000",  // Ensure this matches your frontend URL
    credentials: true,                 // Allow credentials (cookies)
    methods: ['GET', 'POST', 'PUT', 'DELETE'],  // Allow the necessary methods
    allowedHeaders: ['Content-Type'],  // Allow the necessary headers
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

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});