import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();

// Importing routers
import commentsRouter from './api/comments';
import commentSectionRouter from './api/comment_section';
import websiteRouter from './api/website';
import userRouter from './api/user';
import reactionsRouter from './api/reactions';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
    origin: process.env.FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type'],
}));

// Middleware to parse JSON bodies
app.use(express.json());

// Adding routers to the API
app.use('/api/comments', commentsRouter);
app.use('/api/comment_section', commentSectionRouter);
app.use('/api/website', websiteRouter);
app.use('/api/user', userRouter);
app.use('/api/reactions', reactionsRouter);


app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Yaply API is running! 🚀', status: 'success' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});