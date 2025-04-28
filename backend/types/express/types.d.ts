import { JwtPayload } from 'jsonwebtoken';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        userName: string;
        userDisplayName: string | null;
        userPfp: string | null;
        isModerator?: boolean;
      } | JwtPayload;
    }
  }
}

export { };