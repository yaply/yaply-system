import jwt from 'jsonwebtoken';

const JWT_ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET!;
const JWT_REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET!;

export function generateAccessToken(userId: string, userName: string | null = null, userDisplayName: string | null = null, userPfp: string | null = null) {
  return jwt.sign({ userId, userName, userDisplayName, userPfp }, JWT_ACCESS_SECRET, { expiresIn: '6h' }); // 6h
}

export function generateRefreshToken(userId: string, userName: string | null = null, userDisplayName: string | null = null, userPfp: string | null = null) {
  return jwt.sign({ userId, userName, userDisplayName, userPfp }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}