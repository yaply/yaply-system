// Real HTTP + JWT + PostgreSQL integration; deliberately requires a dedicated test database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {PrismaClient}=require('@prisma/client');
const load=require('../load-ts.cjs');
const {randomUUID}=require('node:crypto');
const database = new URL(process.env.DATABASE_URL || 'postgresql://localhost/missing');
if (database.pathname !== '/yaply_test' || process.env.YAPLY_TEST_DATABASE !== '1') throw Error('Use an isolated yaply_test database and set YAPLY_TEST_DATABASE=1');
process.env.FRONTEND_URL='https://embed.yaply.net';
process.env.ACCESS_TOKEN_SECRET='integration-access-secret-not-for-production';
process.env.REFRESH_TOKEN_SECRET='integration-refresh-secret-not-for-production';
const bridge=load('../src/api/auth/embed.ts');
const token=load('../src/api/auth/token.ts');
const db=new PrismaClient();
test('real HTTP bridge issues exactly one scoped session under concurrent redemption',async()=>{
 const app=express();app.use(express.json());app.use('/embed',bridge.default);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 const id=bridge.randomHex(), verifier=bridge.randomHex(), suffix=randomUUID();let user;
 const post=(route,body,origin=process.env.FRONTEND_URL)=>fetch(`http://127.0.0.1:${server.address().port}/embed/${route}`,{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)});
 try{
  user=await db.users.create({data:{user_name:`test-${suffix}`,user_email:`${suffix}@example.test`}});
  assert.equal((await post('start',{id,challenge:bridge.hash(verifier),site:'https://publisher.example'})).status,201);
  assert.equal((await post('status',{id,verifier},'https://evil.example')).status,403);
  assert.equal((await post('exchange',{id,verifier})).status,409);
  assert.equal(await bridge.completeEmbed(id,user.user_id),true);
  const responses=await Promise.all(Array.from({length:5},()=>post('exchange',{id,verifier})));
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409,409,409,409]);
  const session=await responses.find(r=>r.ok).json();
  assert.equal(token.verifyAccessToken(session.access_token).scope,'embed');
  assert.equal(token.verifyRefreshToken(session.refresh_token).userId,user.user_id);
  assert.throws(()=>token.verifyAccessToken(session.refresh_token));
  assert.equal((await db.embedAuthTransaction.findUnique({where:{id}})).status,'consumed');
 }finally{try{await db.embedAuthTransaction.deleteMany({where:{id}});if(user)await db.users.delete({where:{user_id:user.user_id}});}finally{await db.$disconnect();await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}}
});
