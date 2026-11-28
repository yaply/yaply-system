const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const React=require('react');
const {createRoot}=require('react-dom/client');
const load=require('../load-ts.cjs');
function dom(){const d=new JSDOM('<div id="root"></div>',{url:'https://embed.yaply.net'});global.window=d.window;global.document=d.window.document;global.IS_REACT_ACT_ENVIRONMENT=true;return d;}
function cleanup(d){d.window.close();delete global.window;delete global.document;delete global.IS_REACT_ACT_ENVIRONMENT;}
test('actual DOMPurify removes script, event handlers and javascript links while preserving markup',()=>{
 const d=dom();try{process.env.NEXT_PUBLIC_LANDING_PAGE_URL='https://yaply.net';const {sanitizeComment}=load('../src/app/embed/comments/hooks/useSanitizeComment.tsx');const html=sanitizeComment('<script>alert(1)</script><p onclick="alert(1)"><strong>hello</strong><a href="javascript:alert(1)">bad</a><a href="/u/alice">Alice</a></p>');const el=d.window.document.createElement('div');el.innerHTML=html;assert.equal(el.querySelector('script'),null);assert.equal(el.querySelector('p').hasAttribute('onclick'),false);assert.equal(el.querySelector('strong').textContent,'hello');assert.equal(el.querySelector('a').hasAttribute('href'),false);assert.equal(el.querySelectorAll('a')[1].getAttribute('href'),'https://yaply.net/user/alice');}finally{cleanup(d);}
});
test('real React verification hook consumes tokens once, rejects stale tokens and clears on close',async()=>{
 const d=dom();const root=createRoot(document.getElementById('root'));let widget,hook;const originalNow=Date.now;
 const {useCommentVerification}=load('../src/app/embed/comments/components/CommentVerification.tsx',{'@marsidev/react-turnstile':{Turnstile:props=>{widget=props;return null;}},'../context/ThemeContext':{useTheme:()=>({theme:'light'})}});
 function Probe({active}){hook=useCommentVerification(active);return hook.verification;}
 const render=active=>React.act(async()=>root.render(React.createElement(Probe,{active})));
 const success=token=>React.act(async()=>widget.onSuccess(token));
 try{await render(true);assert.equal(hook.ready,false);assert.equal(widget.options.appearance,'always');await success('first');assert.equal(hook.ready,true);await React.act(async()=>{assert.equal(hook.consume(),'first');assert.equal(hook.consume(),null);});assert.equal(hook.ready,false);
 await success('stale');Date.now=()=>originalNow()+100001;await React.act(async()=>assert.equal(hook.consume(),null));Date.now=originalNow;
 await success('cancelled');await render(false);assert.equal(hook.ready,false);assert.equal(hook.consume(),null);await render(true);assert.equal(hook.ready,false);await success('expired');await React.act(async()=>widget.onExpire());assert.equal(hook.ready,false);
 }finally{Date.now=originalNow;await React.act(async()=>root.unmount());cleanup(d);}
});
