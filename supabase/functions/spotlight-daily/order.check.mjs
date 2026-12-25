import {readFileSync} from 'fs'; import assert from 'assert'; import {stripTypeScriptTypes} from 'module';
async function run(file,{dry=false}={}){
 const ev=[]; let src=stripTypeScriptTypes(readFileSync(new URL(file, import.meta.url),'utf8')).replace(/^import .*$/m,'');
 const quote={n:30,text:'Q',author:'A',comment:null,image_path:'x.png',post_count:0};
 const chain=(t)=>{const o={op:'select',then:(r)=>r({data:t==='spotlight_runs'?{id:9}:null})};for(const m of['select','eq','order','limit'])o[m]=()=>o;o.single=async()=>({data:t==='spotlight_settings'?{value:'tok'}:t==='spotlight_quotes'?quote:{id:9}});o.update=(v)=>{ev.push(['update',t,JSON.parse(JSON.stringify(v))]);return o};o.insert=(v)=>{ev.push(['insert',t,JSON.parse(JSON.stringify(v))]);return o};return o};
 const sb={from:chain,storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:'http://i'}})})}};
 let h;const bg=[];const plats=['linkedin','twitter','instagram','youtube'];
 const f=async(u,o={})=>{const j=(b,s=200)=>({ok:true,status:s,json:async()=>b});if(o.method==='HEAD')return{ok:true};if(u.endsWith('/media'))return j({url:'m'});if(u.endsWith('/users/me/accounts'))return j({items:plats.map((p,i)=>({id:i,platform:p,username:p}))});if(u.includes('subaccounts'))return j({items:[]});if(o.method==='POST'){ev.push(['post',JSON.parse(o.body).post.content.platform]);return j({postSubmissionId:'s'+ev.length},201)}ev.push(['poll']);return j({status:'published',publicUrl:'http://p'})};
 new Function('createClient','Deno','fetch','EdgeRuntime','setTimeout','Response','return (()=>{'+src+'})()')(()=>sb,{env:{get:()=>'k'},serve:x=>h=x},f,{waitUntil:p=>bg.push(p)},(r)=>{setImmediate(r)},Response);
 const res=await h(new Request('http://x/'+(dry?'?dry=1':''),{headers:{'x-cron-token':'tok'}}));ev.push(['response']);const body=await res.json();await Promise.all(bg);
 const no=await h(new Request('http://x/'));assert.equal(no.status,403);return{ev,body,bg};
}
const idx=(ev,f)=>ev.findIndex(f);
const n=await run('index.ts');
const mark=idx(n.ev,e=>e[0]==='update'&&e[1]==='spotlight_quotes');
assert.equal(n.ev.filter(e=>e[0]==='post').length,3);assert.ok(mark<idx(n.ev,e=>e[0]==='poll'));assert.equal(n.ev[mark][2].post_count,1);
assert.ok(n.body.ok&&n.body.quote===30);
const last=n.ev.filter(e=>e[0]==='update'&&e[1]==='spotlight_runs').at(-1)[2].detail;assert.ok(last.every(r=>r.state==='published'&&r.url));
const d=await run('index.ts',{dry:true});assert.equal(d.ev.filter(e=>e[0]==='post'||e[0]==='poll'||(e[0]==='update')).length,0);assert.equal(d.bg.length,0);
console.log('spotlight checks passed');
