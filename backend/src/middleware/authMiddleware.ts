import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../api/auth/token';
import { canUseEmbedSession } from './embedScope';

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  let token = null;
  let authSource = 'cookie';

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
    authSource = 'bearer';
  } else {
    token = req.cookies?.access_token;
  }

  if (!token) {
    res.status(401).json({ message: 'Authentication token is required.' });
    return;
  }

  try {
    const decoded = verifyAccessToken(token) as {
      userId: string;
      scope?: "embed";
      userName?: string | null;
      userDisplayName?: string | null;
      userPfp?: string | null;
    };

    if (decoded.scope === 'embed' && (authSource !== 'bearer' || !canUseEmbedSession(req.originalUrl))) {
      res.status(403).json({ message: 'This action requires signing in to the Yaply website.' }); return;
    }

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

      const isAdmin = await prisma.website.findFirst({
        where: {
          id: website_id,
          admins: {
            some: {
              user_id: req.user?.userId
            }
          }
        }
      });

      if (req.user) req.user.isModerator = isModerator ? true : false;
      if (req.user) req.user.isAdmin = isAdmin ? true : false;
    }

    // Check if user is currently banned from the website
    if (comment_section_id) {
      const websiteId = decodeURIComponent(comment_section_id).split('$$$<<<>>>...')[0];

      const banRecord = await prisma.websiteBan.findFirst({
        where: {
          website_id: websiteId,
          user_id: req.user?.userId,
          OR: [
            { unban_at: null }, // Still banned
            { unban_at: { gte: new Date() } } // Unban date is in the future
          ]
        },
        include: {
          issued_by: {
            select: {
              user_name: true,
              user_display_name: true,
              user_pfp: true
            }
          }
        }
      });

      if (banRecord) {
        const banInfo = {
          reason: banRecord.reason,
          banned_at: banRecord.banned_at,
          unban_at: banRecord.unban_at,
          issued_by: banRecord.issued_by
        };

        if (req.user) req.user.isBanned = true;
        if (req.user) req.user.banInfo = banInfo;
      } else {
        if (req.user) req.user.isBanned = false;
      }
    }

    next();
  } catch (err) {
    console.error('[AUTH_MIDDLEWARE_ERROR]', err);
    res.status(400).json({ message: 'Invalid or expired token.' });
  }
};

export default authMiddleware;
