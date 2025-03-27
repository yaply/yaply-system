import express, { Request, Response, Router } from 'express';

const router = Router();

router.post('/', (req: Request, res: Response) => {
    const { comment } = req.body as { comment: string };

    if (!comment) {
        res.status(400).json({ message: 'Comment is required', status: 'error' });
        return;
    }

    res.json({ message: 'This is the endpoint for adding a comment.', status: 'success', data: { comment } });
});

export default router;