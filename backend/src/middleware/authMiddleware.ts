import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  console.log(req.cookies);

  const token = req.cookies?.access_token;

  console.log(token);

  if (!token) {
    res.status(401).json({ message: 'Authentication token is required.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET as string) as {
      userId: string;
      userName?: string | null;
      userDisplayName?: string | null;
      userPfp?: string | null;
    };

    (req as Request & { user?: typeof decoded }).user = decoded;
    next();
  } catch (err) {
    res.status(400).json({ message: 'Invalid or expired token.' });
  }
};

export default authMiddleware;
