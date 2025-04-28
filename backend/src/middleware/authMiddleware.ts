import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    console.log(decoded);

    (req as Request & { user?: typeof decoded }).user = decoded;

    // check if user is a moderator of the current comment section
    const { comment_section_id } = req.body as {
      comment_section_id?: string; // Make comment_section_id optional
    };

    if (comment_section_id) {
      const website_id = decodeURIComponent(comment_section_id).split('$$$<<<>>>...')[0];

      // Check if the user is a moderator of the current website using website_id
      const isModerator = await prisma.website.findFirst({
        where: {
          id: website_id,
          moderators: {
            some: {
              user_id: req.user?.userId
            }
          }
        }
      });

      if (req.user) req.user.isModerator = isModerator ? true : false;
    }

    next();  // Call next() to move to the next middleware or route handler
  } catch (err) {
    console.error('[AUTH_MIDDLEWARE_ERROR]', err);
    res.status(400).json({ message: 'Invalid or expired token.' });
  }
};

export default authMiddleware;
