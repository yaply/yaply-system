import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = express.Router();

// Protect this route with the authMiddleware
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    // Get userId from the decoded JWT (authMiddleware adds it to req.userId)
    const userId = req.user?.userId;
    const userName = req.user?.userName;

    if (!userId) {
        res.status(401).json({ message: 'Unauthorized access.' });
        return;
    }

    // Fetch the user from the database using the userId
    const user = await prisma.users.findUnique({
      where: {
        user_id: userId,
      },
      select: {
        user_id: true,
        user_name: true,
        user_email: true,
        user_display_name: true,
        user_pfp: true,
      },
    });

    if (!user) {
      res.status(404).json({ message: 'User not found.' });
      return;
    }

    // Send back the user data
    res.json(user);
    return;
  } catch (err) {
    console.error('[ERROR]', err);
    res.status(500).json({ message: 'Internal server error.' })
    return;
}
});

export default router;