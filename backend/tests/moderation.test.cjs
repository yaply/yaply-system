const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs');
const {check_content_against_rules: scan, check_for_bad_words: badWords, check_for_possible_spam: spam, handle_auto_action: action} = load('../src/api/comments/add_comment_helper_functions.ts', {'string-similarity': {compareTwoStrings: (a,b) => Number(a === b)}});
test('literal moderation rules are case insensitive and match whole words', () => {
 assert.deepEqual(scan('CAT catapult cat', [{words:'cat',action:'flag'}]), [{word:'CAT',action:'flag'},{word:'cat',action:'flag'}]);
});
test('regex rules, blank terms and invalid regex', () => {
 assert.deepEqual(scan('spam42 ok', [{words:',/[invalid/,/spam[0-9]+/',action:'delete'}]), [{word:'spam42',action:'delete'}]);
});
test('empty rules allow ordinary comments', () => assert.deepEqual(scan('hello', []), []));
test('bad word scanner reports original offsets', async () => {
 const word = require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/api/comments/lists/bad_words_en.txt'),'utf8').split(/\r?\n/).map(x=>x.trim()).find(Boolean).toLowerCase();
 const text = ` ${word.toUpperCase()} `;
 assert.ok((await badWords(text)).some(x=>x.bad_word===word && x.start_position===1 && x.end_position===1+word.length));
});
test('spam threshold and user-specific recent lookup', async () => {
 for (const count of [0,2,3,5]) {
  const db={comment:{findMany:async ({where,take})=>{assert.equal(where.commenter_id,'u');assert.equal(take,5);assert.ok(where.commented_time.gte instanceof Date);return Array.from({length:count},()=>({content:'hello'}));}}};
  assert.equal(await spam('u','hello',db),count>=3);
 }
});
test('delete takes priority over flag', async () => {
 const writes=[]; const db={comment:{update:async x=>writes.push(x)},autoFlag:{create:async()=>assert.fail('lower-priority flag')}};
 const result=await action({prisma:db,comment:{id:5,commenter_id:'u'},commentSection:{id:'s'},website:{id:'w'},results:[{word:'x',action:'flag'},{word:'y',action:'delete'}]});
 assert.equal(result.found_issue_,true);assert.deepEqual(writes,[{where:{id:5},data:{is_deleted:true,content:'[deleted]'}}]);
});
