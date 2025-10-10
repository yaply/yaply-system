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
        isAdmin?: boolean;
        isBanned?: boolean;
        banInfo?: {
          reason: string,
          banned_at: string,
          unban_at: string,
          issued_by: {
            user_id: string,
            user_name: string,
            user_display_name: string,
            user_pfp: string,
          }
        }
      } | JwtPayload;
    }
  }
}

export { };