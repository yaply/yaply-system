const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const React=require('react');
const {createRoot}=require('react-dom/client');
const load=require('../load-ts.cjs');

test('voter pages append backend results without client-side duplicate filtering',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'https://embed.yaply.net'});
 global.window=dom.window;
 global.document=dom.window.document;
 global.IS_REACT_ACT_ENVIRONMENT=true;
 global.IntersectionObserver=class{observe(){} disconnect(){}};
 const originalFetch=global.fetch;
 global.fetch=async()=>({json:async()=>({status:'success',data:[
  {user_id:'user-1',user_name:'alice',user_display_name:'Alice',user_pfp:''},
  {user_id:'user-1',user_name:'alice',user_display_name:'Alice',user_pfp:''},
 ]})});
 const {default:VotersPopup}=load('../src/app/embed/comments/components/VotersPopup.tsx',{
  'framer-motion':{
   motion:{div:React.forwardRef((props,ref)=>React.createElement('div',{...props,ref}))},
   AnimatePresence:({children})=>children,
  },
 });
 const root=createRoot(document.getElementById('root'));
 try{
  await React.act(async()=>root.render(React.createElement(VotersPopup,{commentId:1,type:'upvote',onClose(){}})));
  assert.equal(document.querySelectorAll('a').length,2);
 }finally{
  await React.act(async()=>root.unmount());
  dom.window.close();
  global.fetch=originalFetch;
  delete global.window;
  delete global.document;
  delete global.IS_REACT_ACT_ENVIRONMENT;
  delete global.IntersectionObserver;
 }
});
