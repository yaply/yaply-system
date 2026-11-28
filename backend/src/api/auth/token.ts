import jwt from 'jsonwebtoken';

const JWT_ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET!;
const JWT_REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET!;

export function generateAccessToken(userId: string, userName: string | null = null, userDisplayName: string | null = null, userPfp: string | null = null, scope?: "embed") {
  return jwt.sign({ userId, userName, userDisplayName, userPfp, ...(scope ? { scope } : {}) }, JWT_ACCESS_SECRET, { expiresIn: '6h' }); // 6h
}

export function generateRefreshToken(userId: string, userName: string | null = null, userDisplayName: string | null = null, userPfp: string | null = null, scope?: "embed") {
  return jwt.sign({ userId, userName, userDisplayName, userPfp, ...(scope ? { scope } : {}) }, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string) {
  const payload = jwt.verify(token, JWT_ACCESS_SECRET);
  if (typeof payload === "string" || typeof payload.userId !== "string" || payload.aud) throw new Error("Invalid access token");
  return payload;
}

export function verifyRefreshToken(token: string) {
  const payload = jwt.verify(token, JWT_REFRESH_SECRET);
  if (typeof payload === "string" || typeof payload.userId !== "string" || payload.aud) throw new Error("Invalid refresh token");
  return payload;
}