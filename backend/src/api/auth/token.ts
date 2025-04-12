import jwt from 'jsonwebtoken';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

export function generateAccessToken(userId: string, userName: string | null = null) {
  return jwt.sign({ userId, userName }, JWT_ACCESS_SECRET, { expiresIn: '30m' });
}

export function generateRefreshToken(userId: string, userName: string | null = null) {
  return jwt.sign({ userId, userName }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}