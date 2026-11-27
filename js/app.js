const $=s=>document.querySelector(s);
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e};
const api=async(u,m='GET',b)=>{const r=await fetch(u,{method:m,headers:b?{'Content-Type':'application/json'}:{},body:b&&JSON.stringify(b)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'خطأ');return j};
let user=null;
const safeUrl=u=>/^(https?:\/\/|images\/)/i.test(u)?u:'';

function renderAuth(){
 const a=$('#auth');a.replaceChildren();
 if(!user){const l=el('a','btn','تسجيل الدخول بديسكورد');l.href='/auth/login';a.append(l);return}
 const i=el('img');i.src=user.avatarUrl;i.alt='';
 const n=el('span',null,user.name);
 const o=el('a','btn danger','خروج');o.href='/auth/logout';
 a.append(i,n,o);
 $('#panel').hidden=user.role!=='owner';
}
async function loadMods(){
 const g=$('#modsGrid'),mods=await api('/api/mods');g.replaceChildren();
 if(!mods.length)g.append(el('p','empty','لا توجد مودات بعد'));
 mods.forEach(m=>{
  const c=el('div','script-card mod-card');
  const im=el('img','cover');im.src=safeUrl(m.image);im.alt=m.title;
  c.append(im,el('h3',null,m.title),el('p',null,m.desc));
  if(m.link){const d=el('a','btn','تحميل');d.href=safeUrl(m.link);d.target='_blank';d.rel='noopener noreferrer';c.append(d)}
  if(user&&user.role==='owner'){const x=el('button','btn danger','حذف');x.style.marginRight='8px';
   x.onclick=async()=>{if(confirm('حذف هذا المود؟')){await api('/api/mods/'+m.id,'DELETE');loadMods()}};c.append(x)}
  g.append(c)});
}
async function loadTeam(){
 const g=$('#teamGrid'),list=await api('/api/devs');g.replaceChildren();
 if(!list.length)g.append(el('p','empty','لا يوجد أعضاء بعد'));
 list.forEach(p=>{
  const c=el('div','script-card team-card');
  const im=el('img');im.src=p.avatarUrl;im.alt=p.name;
  c.append(im,el('h3',null,p.name),el('p','handle','@'+(p.username||p.id)),
   el('span','badge '+p.role,p.role==='owner'?'👑 Owner':'تتبع مطور'));
  if(user&&user.role==='owner'&&p.role==='dev'){const x=el('button','btn danger','إزالة');x.style.display='block';x.style.margin='12px auto 0';
   x.onclick=async()=>{await api('/api/devs/'+p.id,'DELETE');loadTeam()};c.append(x)}
  g.append(c)});
}
const msg=(t,bad)=>{const m=$('#panelMsg');m.textContent=t;m.style.color=bad?'#e74c3c':'#27d610'};
$('#mPublish').onclick=async()=>{try{
 await api('/api/mods','POST',{title:$('#mTitle').value,desc:$('#mDesc').value,image:$('#mImage').value.trim(),link:$('#mLink').value.trim()});
 ['#mTitle','#mDesc','#mImage','#mLink'].forEach(s=>$(s).value='');msg('تم النشر ✅');loadMods()}catch(e){msg(e.message,1)}};
$('#dAdd').onclick=async()=>{try{await api('/api/devs','POST',{id:$('#dId').value.trim()});$('#dId').value='';msg('تمت إضافة الرتبة ✅');loadTeam()}catch(e){msg(e.message,1)}};

(async()=>{
 try{user=(await api('/api/me')).user}catch{}
 renderAuth();loadMods();loadTeam();
 setInterval(loadTeam,60000); // تحديث تلقائي لأسماء وصور الفريق
})();
