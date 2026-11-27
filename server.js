// Mods Store — سيرفر بدون مكتبات (Node 18+)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
try{fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/).forEach(l=>{const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^["']|["']$/g,'')})}catch{}
const {DISCORD_CLIENT_ID:CID,DISCORD_CLIENT_SECRET:SEC,DISCORD_BOT_TOKEN:BOT,BASE_URL='http://localhost:3000',PORT=3000,OWNER_USERNAME='dz.tr'}=process.env;
const DB_FILE=path.join(__dirname,'data','db.json');
let db={ownerId:null,users:{},sessions:{},devs:[],mods:[
 {id:'m1',title:'مستخرج عام',desc:'نظام يسمح للاعبين بإخراج سياراتهم من أي مكان على الخريطة بشكل سهل وسريع.',image:'images/mod1.png',link:''},
 {id:'m2',title:'تاب',desc:'يعرض معلومات اللاعبين داخل السيرفر، مثل الاسم والرتبة والفريق.',image:'images/mod2.png',link:''},
 {id:'m3',title:'رسالة من السيرفر',desc:'رسائل تنبيه أو تعليمات تُعرض من السيرفر لكل اللاعبين بشكل مباشر.',image:'images/mod3.png',link:''}]};
try{db={...db,...JSON.parse(fs.readFileSync(DB_FILE,'utf8'))}}catch{}
const save=()=>{fs.mkdirSync(path.dirname(DB_FILE),{recursive:true});fs.writeFileSync(DB_FILE+'.tmp',JSON.stringify(db));fs.renameSync(DB_FILE+'.tmp',DB_FILE)};
const rnd=()=>crypto.randomBytes(24).toString('hex');
const dj=async(u,o)=>{const r=await fetch('https://discord.com/api/v10'+u,o);if(!r.ok)throw new Error('discord '+r.status);return r.json()};
const upsert=u=>{db.users[u.id]={...(db.users[u.id]||{}),id:u.id,username:u.username,name:u.global_name||u.username,avatar:u.avatar||null}};
const avatar=u=>u.avatar?`https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith('a_')?'gif':'png'}?size=256`:`https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id)>>22n)%6n)}.png`;
const pub=u=>u&&{id:u.id,name:u.name||u.username||u.id,username:u.username||'',avatarUrl:avatar(u)};
const role=id=>id===db.ownerId?'owner':db.devs.includes(id)?'dev':'user';
async function refresh(id){if(!BOT)return;try{upsert(await dj('/users/'+id,{headers:{Authorization:'Bot '+BOT}}));save()}catch{}}
// تحديث تلقائي لحسابات المطورين والمالك (الاسم + الصورة) كل 10 دقائق
setInterval(async()=>{for(const id of [db.ownerId,...db.devs].filter(Boolean)){await refresh(id);await new Promise(r=>setTimeout(r,500))}},10*60*1000);

const HDR={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin'};
const cookies=r=>Object.fromEntries((r.headers.cookie||'').split(';').map(c=>c.trim().split('=')).filter(c=>c[0]));
const send=(res,code,body,h={})=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8',...HDR,...h});res.end(typeof body==='string'?body:JSON.stringify(body))};
const redirect=(res,to,c=[])=>{res.writeHead(302,{Location:to,'Set-Cookie':c,'Cache-Control':'no-store',...HDR});res.end()};
const me=r=>{const s=db.sessions[cookies(r).sid];return s&&db.users[s.uid]};
const body=r=>new Promise(ok=>{let d='';r.on('data',c=>{d+=c;if(d.length>1e5)r.destroy()});r.on('end',()=>{try{ok(JSON.parse(d||'{}'))}catch{ok({})}})});
const okUrl=s=>/^(https?:\/\/|images\/)/i.test(s||'');
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon'};

http.createServer(async(req,res)=>{
 const url=new URL(req.url,BASE_URL),p=url.pathname,m=req.method;
 try{
 if(p==='/auth/login'){
  if(!CID)return send(res,500,{error:'DISCORD_CLIENT_ID غير مضبوط في .env'});
  const st=rnd();return redirect(res,`https://discord.com/oauth2/authorize?client_id=${CID}&response_type=code&scope=identify&state=${st}&redirect_uri=${encodeURIComponent(BASE_URL+'/auth/callback')}`,[`st=${st}; HttpOnly; Path=/; Max-Age=600; SameSite=Lax`]);}
 if(p==='/auth/callback'){
  if(!url.searchParams.get('code')||url.searchParams.get('state')!==cookies(req).st)return redirect(res,'/?error=auth');
  const t=await dj('/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID,client_secret:SEC,grant_type:'authorization_code',code:url.searchParams.get('code'),redirect_uri:BASE_URL+'/auth/callback'})});
  const u=await dj('/users/@me',{headers:{Authorization:'Bearer '+t.access_token}});
  upsert(u);
  // أول مرة يدخل dz.tr يتثبت كمالك بالـ ID (حتى لو غيّر اسمه ما يتسرق)
  if(!db.ownerId&&u.username.toLowerCase()===OWNER_USERNAME.toLowerCase())db.ownerId=u.id;
  const sid=rnd();db.sessions[sid]={uid:u.id,t:Date.now()};
  for(const k in db.sessions)if(Date.now()-db.sessions[k].t>30*864e5)delete db.sessions[k];
  save();return redirect(res,'/',[`sid=${sid}; HttpOnly; Path=/; Max-Age=${30*86400}; SameSite=Lax${BASE_URL.startsWith('https')?'; Secure':''}`]);}
 if(p==='/auth/logout'){delete db.sessions[cookies(req).sid];save();return redirect(res,'/',['sid=; Path=/; Max-Age=0']);}
 if(p==='/api/me'){const u=me(req);return send(res,200,{user:u?{...pub(u),role:role(u.id)}:null});}
 if(p==='/api/mods'&&m==='GET')return send(res,200,db.mods);
 if(p==='/api/devs'&&m==='GET'){
  const list=[db.ownerId&&{...pub(db.users[db.ownerId]),role:'owner'},...db.devs.map(id=>({...pub(db.users[id]||{id}),role:'dev'}))].filter(Boolean);
  return send(res,200,list);}
 if(p.startsWith('/api/')){ // الباقي للمالك فقط
  const u=me(req);if(!u||role(u.id)!=='owner')return send(res,403,{error:'للمالك فقط'});
  if(m!=='DELETE'&&!(req.headers['content-type']||'').includes('application/json'))return send(res,400,{error:'bad request'});
  if(p==='/api/mods'&&m==='POST'){const b=await body(req);
   const t=String(b.title||'').trim().slice(0,80),d=String(b.desc||'').trim().slice(0,400);
   if(!t||!d||!okUrl(b.image)||(b.link&&!okUrl(b.link)))return send(res,400,{error:'تأكد من العنوان والوصف وروابط الصورة/التحميل (http/https)'});
   const mod={id:rnd().slice(0,10),title:t,desc:d,image:b.image,link:b.link||'',by:u.id};db.mods.unshift(mod);save();return send(res,200,mod);}
  if(p.startsWith('/api/mods/')&&m==='DELETE'){db.mods=db.mods.filter(x=>x.id!==p.split('/')[3]);save();return send(res,200,{ok:1});}
  if(p==='/api/devs'&&m==='POST'){const id=String((await body(req)).id||'').trim();
   if(!/^\d{15,22}$/.test(id))return send(res,400,{error:'ID ديسكورد غير صحيح (أرقام فقط)'});
   if(!db.users[id])db.users[id]={id};
   await refresh(id);if(!db.devs.includes(id)&&id!==db.ownerId)db.devs.push(id);save();return send(res,200,{ok:1});}
  if(p.startsWith('/api/devs/')&&m==='DELETE'){db.devs=db.devs.filter(x=>x!==p.split('/')[3]);save();return send(res,200,{ok:1});}
  return send(res,404,{error:'not found'});}
 // ملفات الموقع
 let f=p==='/'?'index.html':decodeURIComponent(p).replace(/^\/+/,'');
 if(!/^(index\.html|favicon\.png|(css|js|images)\/[^/]+)$/.test(f))return send(res,404,'Not found');
 fs.readFile(path.join(__dirname,f),(e,d)=>{if(e)return send(res,404,'Not found');res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream',...HDR});res.end(d)});
 }catch(e){console.error(e.message);send(res,500,{error:'server error'})}
}).listen(PORT,()=>console.log('Mods Store → '+BASE_URL));
