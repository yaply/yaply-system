// Unit tests for the actual route handlers, using an in-memory Prisma double.
// Run: node --test tests/embed-auth.test.cjs (after npm ci)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const rows = new Map(), states = new Map();
const routes = new Map(), middleware = [];
const match = (row, where) => Object.entries(where).every(([key, value]) => {
  if (value && typeof value === 'object' && 'gt' in value) return row[key] > value.gt;
  if (value && typeof value === 'object' && 'lt' in value) return row[key] < value.lt;
  if (value && typeof value === 'object' && 'in' in value) return value.in.includes(row[key]);
  return row[key] === value;
});
function table(map) { return {
  async create({data}) { if (map.has(data.id)) throw Error('duplicate'); map.set(data.id, {...data, status: data.status || 'pending'}); return map.get(data.id); },
  async findFirst({where}) { const row = [...map.values()].find(r => match(r, where)); return row ? {...row} : null; },
  async updateMany({where,data}) { let count = 0; for (const [id,row] of map) if (match(row,where)) { map.set(id,{...row,...data}); count++; } return {count}; },
  async deleteMany({where}) { let count = 0; for (const [id,row] of map) if (match(row,where)) { map.delete(id); count++; } return {count}; },
}; }
const db = { embedAuthTransaction: table(rows), oAuthAttempt: table(states), users: { async findUnique({where}) { return where.user_id === 'user' ? {user_id:'user',user_name:'demo',user_display_name:'Demo',user_pfp:null,user_email:'demo@example.com'} : null; } }, async $transaction(fn) { return fn(db); } };
const origLoad = Module._load, origTs = require.extensions['.ts'];
require.extensions['.ts'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
Module._load = function(id,parent,...args) {
  if (id === '@prisma/client') return {PrismaClient: class {constructor(){return db;}}};
  if (id === 'express') return {Router:()=>({use(fn){middleware.push(fn);},post(p,...fns){routes.set(p,fns.at(-1));}})};
  if (id === 'express-rate-limit') return () => (req,res,next)=>next();
  if (id === './token' || id === '../token') return {generateAccessToken:(...args)=>`access:${args.at(-1)}`,generateRefreshToken:(...args)=>`refresh:${args.at(-1)}`,verifyAccessToken:()=>({userId:'user'})};
  return origLoad.call(this,id,parent,...args);
};
process.env.FRONTEND_URL = 'https://embed.yaply.net';
const bridge = require('../src/api/auth/embed.ts');
const oauth = require('../src/api/auth/oauth/state.ts');
const {canUseEmbedSession} = require('../src/middleware/embedScope.ts');
Module._load = origLoad;
if (origTs) require.extensions['.ts'] = origTs; else delete require.extensions['.ts'];
function response() { return {code:200,body:undefined,cookies:{},status(n){this.code=n;return this;},sendStatus(n){this.code=n;return this;},json(v){this.body=v;return this;},set(){return this;},cookie(k,v){this.cookies[k]=v;return this;},clearCookie(){return this;}}; }
async function call(route,body,origin='https://embed.yaply.net') {
  const req={body,get:(name)=>name==='origin'?origin:undefined}, res=response();
  let proceed=false; middleware[0](req,res,()=>{proceed=true;});
  if (proceed) await routes.get(route)(req,res);
  return res;
}
async function start() {const id=bridge.randomHex(),verifier=bridge.randomHex();assert.equal((await call('/start',{id,challenge:bridge.hash(verifier),site:'https://publisher.example/page'})).code,201);return {id,verifier};}
test('transaction lifecycle, replay, and secret binding',async()=>{
  const tx=await start(); assert.equal((await call('/info',tx)).body.site,'https://publisher.example');
  assert.deepEqual((await call('/status',tx)).body,{status:'pending'});
  assert.equal((await call('/exchange',tx)).code,409);
  assert.equal((await call('/status',{...tx,verifier:bridge.randomHex()})).code,404);
  assert.equal(await bridge.completeEmbed(tx.id,'user'),true);
  assert.equal(await bridge.completeEmbed(tx.id,'user'),false);
  assert.deepEqual((await call('/status',tx)).body,{status:'authenticated'});
  assert.equal((await call('/exchange',{...tx,verifier:bridge.randomHex()})).code,409);
  assert.equal((await call('/exchange',tx,'https://evil.example')).code,403);
  const results=await Promise.all([call('/exchange',tx),call('/exchange',tx)]);
  assert.deepEqual(results.map(r=>r.code).sort(),[200,409]);
  assert.equal(results.find(r=>r.code===200).body.access_token,'access:embed');
  assert.equal((await call('/exchange',tx)).code,409);
});
test('cancellation and expiration prevent authentication and redemption',async()=>{
  const tx=await start(); await call('/cancel',tx); assert.equal(await bridge.completeEmbed(tx.id,'user'),false); assert.equal((await call('/exchange',tx)).code,409);
  const expired=await start(); rows.get(expired.id).expiresAt=new Date(0); assert.equal(await bridge.completeEmbed(expired.id,'user'),false); assert.equal((await call('/status',expired)).code,404);
});
test('OAuth requires valid state, browser proof, provider and explicit approval',async()=>{
  const tx=await start(), res=response();
  const state=await oauth.beginOAuth({query:{state:JSON.stringify({from:'embed',transaction:tx.id})},cookies:{}},res,'google');
  const req={query:{state},cookies:res.cookies};
  assert.equal(await oauth.consumeOAuth({query:{state},cookies:{}},response(),'google'),null);
  assert.equal(await oauth.consumeOAuth(req,response(),'discord'),null);
  assert.equal((await oauth.consumeOAuth(req,response(),'google')).transaction,tx.id);
  assert.equal(await oauth.consumeOAuth(req,response(),'google'),null);
  const ticket=await bridge.stageOAuth(tx.id,'user');
  assert.equal((await call('/exchange',tx)).code,409);
  assert.equal((await call('/approve',{id:tx.id,ticket:bridge.randomHex()})).code,409);
  assert.equal((await call('/approve',{id:tx.id,ticket})).code,200);
  assert.equal((await call('/approve',{id:tx.id,ticket})).code,409);
  assert.equal((await call('/exchange',tx)).code,200);
});
test('registration tickets and scoped route restrictions',async()=>{
  const tx=await start(), ticket=await bridge.saveRegistration(tx.id,'registration-jwt');
  assert.equal(await bridge.registrationToken(tx.id,bridge.randomHex()),null);
  assert.equal(await bridge.registrationToken(tx.id,ticket),'registration-jwt');
  await bridge.completeEmbed(tx.id,'user'); assert.equal(await bridge.registrationToken(tx.id,ticket),null);
  assert.equal(canUseEmbedSession('/api/comments/add_comment'),true);
  assert.equal(canUseEmbedSession('/api/user/me?x=1'),true);
  assert.equal(canUseEmbedSession('/api/user/edit'),false);
  assert.equal(canUseEmbedSession('/api/user/delete'),false);
  assert.equal(canUseEmbedSession('/api/admin/auth/check'),false);
});
