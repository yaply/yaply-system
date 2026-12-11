const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
let handler, cloud, calls, dbCalls;
const router={post(...args){handler=args.at(-1);}};
const multer=()=>({single:()=>()=>{}}); multer.memoryStorage=()=>({});
const rate=()=>()=>{};rate.ipKeyGenerator=()=>'';
load('../src/api/comments/add_comment.ts', {express:{Router:()=>router}, '@prisma/client':{PrismaClient:class{users={findUnique:async()=>{dbCalls++;return null;}}}}, '../../middleware/authMiddleware':()=>{}, multer, '../helper':{}, './add_comment_helper_functions':{}, axios:{post:async(...args)=>{calls.push(args);return cloud();}}, 'express-rate-limit':rate});
async function request(token, user={userId:'u'}) { const res={code:200,status(n){this.code=n;return this;},json(body){this.body=body;return this;}}; await handler({body:{turnstile_token:token},user},res);return res; }
function reset(){calls=[];dbCalls=0;process.env.TURNSTILE_SECRET_KEY='general-secret';process.env.ADD_COMMENTS_TURNSTILE_SECRET_KEY='test-secret';cloud=async()=>({data:{success:true}});}
test('missing or malformed tokens never reach Cloudflare or database',async()=>{reset();for(const t of [undefined,null,{},' ','x'.repeat(2049)])assert.equal((await request(t)).code,400);assert.equal(calls.length,0);assert.equal(dbCalls,0);});
test('missing secret fails closed',async()=>{reset();delete process.env.ADD_COMMENTS_TURNSTILE_SECRET_KEY;assert.equal((await request('valid')).code,503);assert.equal(calls.length,0);assert.equal(dbCalls,0);});
test('rejected or duplicate token fails before database access',async()=>{reset();cloud=async()=>({data:{success:false,'error-codes':['timeout-or-duplicate']}});assert.equal((await request('token')).code,400);assert.equal(dbCalls,0);});
test('provider outage fails closed',async()=>{reset();cloud=async()=>{throw Error('offline');};assert.equal((await request('token')).code,503);assert.equal(dbCalls,0);});
test('valid token reaches user lookup and uses bounded Siteverify request',async()=>{reset();assert.equal((await request('token')).code,400);assert.equal(dbCalls,1);const [url,body,options]=calls[0];assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(body.get('secret'),'test-secret');assert.equal(body.get('response'),'token');assert.equal(options.timeout,10000);});
