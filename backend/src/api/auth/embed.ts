import { Router, Request } from 'express';
import { Prisma, PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import rateLimit from 'express-rate-limit';
import { generateAccessToken, generateRefreshToken } from './token';

const prisma = new PrismaClient();
const router = Router();
export const randomHex = () => randomBytes(32).toString('hex');
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const isHex = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const active = () => ({ status: 'pending', expiresAt: { gt: new Date() } });
export const isEmbedOrigin = (req: Request) => {
  try { return req.get('origin') === new URL(process.env.FRONTEND_URL!).origin; } catch { return false; }
};
export async function pendingEmbed(id: unknown) {
  if (!isHex(id)) return null;
  return prisma.embedAuthTransaction.findFirst({ where: { id, ...active() } });
}
export class EmbedRegistrationConflict extends Error {
  constructor() {
    super('Authentication transaction expired.');
  }
}
export async function completeEmbed(id: string, userId: string, db: Prisma.TransactionClient = prisma, ticket?: string) {
  const where = { id, ...active(), ...(ticket === undefined ? {} : { registrationHash: hash(ticket) }) };
  return (await db.embedAuthTransaction.updateMany({ where, data: { status: 'authenticated', userId, registrationHash: null, registrationToken: null, oauthApprovalHash: null, oauthApprovalUserId: null, expiresAt: new Date(Date.now() + 120000) } })).count === 1;
}
// OAuth callback stages an identity, but the trusted Yaply tab must explicitly approve it.
export async function stageOAuth(id: string, userId: string) {
  const ticket = randomHex();
  const result = await prisma.embedAuthTransaction.updateMany({ where: { id, ...active() }, data: { oauthApprovalHash: hash(ticket), oauthApprovalUserId: userId } });
  if (!result.count) throw new Error('Expired authentication transaction');
  return ticket;
}
export async function saveRegistration(id: string, token: string) {
  const ticket = randomHex();
  const result = await prisma.embedAuthTransaction.updateMany({ where: { id, ...active() }, data: { registrationHash: hash(ticket), registrationToken: token } });
  if (!result.count) throw new Error('Expired authentication transaction');
  return ticket;
}
export async function registrationToken(id: unknown, ticket: unknown) {
  if (!isHex(id) || !isHex(ticket)) return null;
  const row = await prisma.embedAuthTransaction.findFirst({ where: { id, ...active(), registrationHash: hash(ticket) } });
  return row?.registrationToken ?? null;
}
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!isEmbedOrigin(req)) { res.status(403).json({ message: 'Invalid origin.' }); return; }
  next();
});
router.use(rateLimit({ windowMs: 60000, max: 180, standardHeaders: true, legacyHeaders: false }));
router.post('/start', rateLimit({ windowMs: 60000, max: 20 }), async (req, res) => {
  const { id, challenge, site } = req.body;
  if (!isHex(id) || !isHex(challenge)) { res.status(400).json({ message: 'Invalid transaction.' }); return; }
  let origin = 'Unknown website';
  try { const url = new URL(site); if (['http:', 'https:'].includes(url.protocol)) origin = url.origin; } catch {}
  try {
    await prisma.embedAuthTransaction.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await prisma.embedAuthTransaction.create({ data: { id, challenge, site: origin, expiresAt: new Date(Date.now() + 600000) } });
    res.status(201).json({ status: 'pending' });
  } catch { res.status(409).json({ message: 'Could not start authentication.' }); }
});
router.post('/info', async (req, res) => {
  try { const row = await pendingEmbed(req.body.id); if (!row) { res.sendStatus(404); return; } res.json({ site: row.site }); }
  catch { res.sendStatus(503); }
});
router.post('/approve', async (req, res) => {
  const { id, ticket } = req.body;
  if (!isHex(id) || !isHex(ticket)) { res.sendStatus(400); return; }
  try {
    const where = { id, ...active(), oauthApprovalHash: hash(ticket) };
    const row = await prisma.embedAuthTransaction.findFirst({ where });
    if (!row?.oauthApprovalUserId) { res.sendStatus(409); return; }
    const result = await prisma.embedAuthTransaction.updateMany({ where, data: { status: 'authenticated', userId: row.oauthApprovalUserId, oauthApprovalHash: null, oauthApprovalUserId: null, registrationHash: null, registrationToken: null, expiresAt: new Date(Date.now() + 120000) } });
    if (!result.count) { res.sendStatus(409); return; }
    res.json({ completed: true });
  } catch { res.sendStatus(503); }
});
router.post('/status', async (req, res) => {
  const { id, verifier } = req.body;
  if (!isHex(id) || !isHex(verifier)) { res.sendStatus(400); return; }
  try {
    const row = await prisma.embedAuthTransaction.findFirst({ where: { id, challenge: hash(verifier), expiresAt: { gt: new Date() } } });
    if (!row) { res.sendStatus(404); return; } res.json({ status: row.status });
  } catch { res.sendStatus(503); }
});
router.post('/cancel', async (req, res) => {
  const { id, verifier } = req.body;
  if (!isHex(id) || !isHex(verifier)) { res.sendStatus(400); return; }
  try { await prisma.embedAuthTransaction.updateMany({ where: { id, challenge: hash(verifier), status: { in: ['pending', 'authenticated'] } }, data: { status: 'cancelled', registrationToken: null, registrationHash: null, oauthApprovalHash: null, oauthApprovalUserId: null, userId: null } }); res.sendStatus(204); }
  catch { res.sendStatus(503); }
});
router.post('/exchange', async (req, res) => {
  const { id, verifier } = req.body;
  if (!isHex(id) || !isHex(verifier)) { res.sendStatus(400); return; }
  try {
    const result = await prisma.$transaction(async tx => {
      const where = { id, challenge: hash(verifier), status: 'authenticated', expiresAt: { gt: new Date() } };
      const row = await tx.embedAuthTransaction.findFirst({ where });
      if (!row?.userId) return null;
      const user = await tx.users.findUnique({ where: { user_id: row.userId } });
      if (!user || (await tx.embedAuthTransaction.updateMany({ where, data: { status: 'consumed', registrationToken: null } })).count !== 1) return null;
      return { access_token: generateAccessToken(user.user_id, user.user_name, user.user_display_name, user.user_pfp, "embed"), refresh_token: generateRefreshToken(user.user_id, user.user_name, user.user_display_name, user.user_pfp, "embed") };
    });
    if (!result) { res.sendStatus(409); return; } res.json(result);
  } catch { res.sendStatus(503); }
});
export default router;
