import express, { Request, Response } from 'express';

// Importing routers
import commentsRouter from './api/comments';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Adding routers to the API
app.use('/api/comments', commentsRouter);


app.get('/', (req: Request, res: Response) => {
    res.json({ message: 'Yaply API is running! 🚀', status: 'success' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});