import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { hash, isHex, pendingEmbed, randomHex } from '../embed';
import { verifyAccessToken } from '../token';
const prisma = new PrismaClient();
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api/auth/oauth' };
export async function beginOAuth(req: Request, res: Response, provider: string) {
  const raw = typeof req.query.state === 'string' ? JSON.parse(req.query.state) : {};
  const source = raw.from === 'embed' ? 'embed' : 'landing';
  const embedId = source === 'embed' ? raw.transaction : null;
  if (source === 'embed' && !(await pendingEmbed(embedId))) throw new Error('Invalid transaction');
  let linkEmail: string | null = null;
  if (raw.link_account) {
    if (source !== 'landing') throw new Error('Invalid link');
    const payload = verifyAccessToken(req.cookies?.access_token || '') as { userId: string; scope?: string };
    if (payload.scope) throw new Error("Account linking requires a website session");
    const user = await prisma.users.findUnique({ where: { user_id: payload.userId } });
    if (!user || user.user_email !== raw.link_account) throw new Error('Invalid link');
    linkEmail = user.user_email;
  }
  const id = randomHex(), proof = randomHex();
  await prisma.oAuthAttempt.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.oAuthAttempt.create({ data: { id, proofHash: hash(proof), provider, source, embedId, linkEmail, expiresAt: new Date(Date.now() + 600000) } });
  res.cookie(`yaply_oauth_${id}`, proof, { ...cookieOptions, maxAge: 600000 });
  return id;
}
export async function consumeOAuth(req: Request, res: Response, provider: string) {
  const id = req.query.state;
  if (!isHex(id)) return null;
  const proof = req.cookies?.[`yaply_oauth_${id}`];
  if (!isHex(proof)) return null;
  res.clearCookie(`yaply_oauth_${id}`, cookieOptions);
  return prisma.$transaction(async tx => {
    const where = { id, provider, proofHash: hash(proof), expiresAt: { gt: new Date() } };
    const row = await tx.oAuthAttempt.findFirst({ where });
    if (!row || (await tx.oAuthAttempt.deleteMany({ where })).count !== 1) return null;
    return { from: row.source, transaction: row.embedId, link_account: row.linkEmail };
  });
}
