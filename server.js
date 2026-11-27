const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
try { fs.readFileSync('.env', 'utf8').split(/\r?\n/).forEach(l => { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }); } catch {}
const E = process.env, PORT = +E.PORT || 3000, BASE = (E.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const OWNER = (E.OWNER_DISCORD || 'dz.tr').toLowerCase(), SECRET = E.SESSION_SECRET || crypto.randomBytes(24).toString('hex');
const RANKS = { owner: 'الأونر', assistant: 'مساعد الأونر', deadly: 'مطور فتاك', legendary: 'مطور أسطوري', normal: 'مطور عادي', ready: 'مطور جاهز', beginner: 'مطور مبتدئ', member: 'عضو' };
const CATS = ['هود وعدادات', 'واجهات مستخدم', 'أنيميشن وحركات', 'أنظمة مركبات', 'إضافات سيارات وجنوط', 'خامات وتكستشر', 'خرائط ومباني', 'أنظمة رول بلاي', 'لوحات تسجيل ودخول', 'متاجر وأسواق', 'أدوات إدارة وأدمن', 'أنظمة صوتية وراديو', 'أسلحة ومعدات', 'مؤثرات جرافيك وبصرية', 'تحسين أداء وFPS', 'ملفات سيرفر جاهزة'];
const MAX_FILE = 20 * 1024 * 1024, MAX_IMG = 5 * 1024 * 1024, PER_PAGE = 12;
const UP = path.join('data', 'uploads'); fs.mkdirSync(UP, { recursive: true });
let db = { users: {}, posts: [] }; try { db = JSON.parse(fs.readFileSync('data/db.json', 'utf8')); } catch {}
const save = () => fs.writeFileSync('data/db.json', JSON.stringify(db));
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex').slice(0, 32);
const roleOf = u => u.username.toLowerCase() === OWNER ? 'owner' : (u.role || 'member');
const canUpload = r => r !== 'member';
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
const me = req => { const [id, sig] = (cookies(req).sid || '').split('.'); const u = db.users[id]; return u && sig === sign(id) ? { ...u, role: roleOf(u) } : null; };
const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...extra }); res.end(type.startsWith('application/json') ? JSON.stringify(body) : body); };
const avatar = u => u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : 'https://cdn.discordapp.com/embed/avatars/0.png';
const pub = (p, u) => { const a = db.users[p.author] || { name: 'محذوف', username: '', id: '0' }; const vals = Object.values(p.r || {});
  return { id: p.id, title: p.title, desc: p.desc, cat: p.cat, cover: p.cover ? '/files/' + p.cover : null, big: !!p.link, size: p.size || 0, likes: vals.filter(v => v === 'like').length, dislikes: vals.filter(v => v === 'dislike').length, loves: vals.filter(v => v === 'love').length, downloads: p.downloads || 0, mine: u && p.r ? p.r[u.id] || null : null, author: { name: a.name, avatar: avatar(a), role: RANKS[roleOf(a.username ? a : { username: '' })] || RANKS.member } }; };
const body = (req, limit) => new Promise((ok, no) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > limit) { no(new Error('big')); req.destroy(); } else c.push(d); }); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no); });
function multipart(buf, boundary) { const out = [], b = Buffer.from('--' + boundary); let pos = buf.indexOf(b);
  while (pos !== -1) { const next = buf.indexOf(b, pos + b.length); if (next === -1) break; const part = buf.subarray(pos + b.length + 2, next - 2), he = part.indexOf('\r\n\r\n'); if (he > -1) { const head = part.subarray(0, he).toString(); const fn = /filename="([^"]*)"/.exec(head); out.push({ name: (/name="([^"]*)"/.exec(head) || [])[1], filename: fn && fn[1], data: part.subarray(he + 4) }); } pos = next; }
  return out; }
const MIME = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.css': 'text/css', '.js': 'text/javascript' };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, BASE), p = url.pathname, u = me(req);
    if (p === '/auth/login') { const st = crypto.randomBytes(8).toString('hex');
      return send(res, 302, '', 'text/plain', { Location: `https://discord.com/oauth2/authorize?client_id=${E.DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(BASE + '/auth/callback')}&response_type=code&scope=identify&state=${st}`, 'Set-Cookie': `st=${st}; HttpOnly; Path=/; Max-Age=600; SameSite=Lax` }); }
    if (p === '/auth/callback') {
      if (!url.searchParams.get('code') || url.searchParams.get('state') !== cookies(req).st) return send(res, 400, 'فشل تسجيل الدخول، جرّب مرة ثانية.', 'text/plain; charset=utf-8');
      const t = await (await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, client_secret: E.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: BASE + '/auth/callback' }) })).json();
      if (!t.access_token) return send(res, 400, 'Discord رفض الطلب. تأكد من Client ID/Secret ورابط الرجوع.', 'text/plain; charset=utf-8');
      const d = await (await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + t.access_token } })).json();
      db.users[d.id] = { ...(db.users[d.id] || {}), id: d.id, username: d.username, name: d.global_name || d.username, avatar: d.avatar }; save();
      return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': `sid=${d.id}.${sign(d.id)}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax` }); }
    if (p === '/auth/logout') return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
    if (p === '/api/meta') return send(res, 200, { cats: CATS, ranks: RANKS, me: u && { id: u.id, name: u.name, avatar: avatar(u), role: u.role, rank: RANKS[u.role], canUpload: canUpload(u.role) } });
    if (p === '/api/posts' && req.method === 'GET') {
      const cat = url.searchParams.get('cat'), q = (url.searchParams.get('q') || '').toLowerCase(), pg = Math.max(1, +url.searchParams.get('page') || 1);
      const list = db.posts.filter(x => (!cat || x.cat === cat) && (!q || (x.title + ' ' + x.desc).toLowerCase().includes(q))).sort((a, b) => b.at - a.at);
      return send(res, 200, { total: list.length, pages: Math.max(1, Math.ceil(list.length / PER_PAGE)), items: list.slice((pg - 1) * PER_PAGE, pg * PER_PAGE).map(x => pub(x, u)) }); }
    if (p === '/api/posts' && req.method === 'POST') {
      if (!u || !canUpload(u.role)) return send(res, 403, { error: 'ما عندك صلاحية النشر.' });
      const m = /boundary=(.+)$/.exec(req.headers['content-type'] || ''); if (!m) return send(res, 400, { error: 'طلب غير صالح.' });
      let parts; try { parts = multipart(await body(req, MAX_FILE + MAX_IMG + 1e6), m[1]); } catch { return send(res, 413, { error: 'الملفات كبيرة. الحد 20 ميجا للملف؛ للأكبر استخدم رابط مباشر.' }); }
      const f = {}; parts.forEach(x => f[x.name] = x);
      const txt = n => f[n] && !f[n].filename ? f[n].data.toString().trim() : '';
      const title = txt('title').slice(0, 80), desc = txt('desc').slice(0, 400), cat = txt('cat'), link = txt('link');
      if (!title || !CATS.includes(cat)) return send(res, 400, { error: 'العنوان والقسم مطلوبين.' });
      if (link && !/^https?:\/\//i.test(link)) return send(res, 400, { error: 'الرابط لازم يبدأ بـ http:// أو https://' });
      const post = { id: crypto.randomBytes(6).toString('hex'), title, desc, cat, author: u.id, at: Date.now(), r: {}, downloads: 0 };
      const img = f.cover && f.cover.filename && f.cover.data.length ? f.cover : null, file = f.file && f.file.filename && f.file.data.length ? f.file : null;
      if (img) { const ext = path.extname(img.filename).toLowerCase(); if (!['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) || img.data.length > MAX_IMG) return send(res, 400, { error: 'الصورة لازم png/jpg/webp/gif وأقل من 5 ميجا.' }); post.cover = post.id + ext; fs.writeFileSync(path.join(UP, post.cover), img.data); }
      if (file) { if (file.data.length > MAX_FILE) return send(res, 413, { error: 'الملف أكبر من 20 ميجا. استخدم رابط مباشر.' }); post.file = post.id + '.bin'; post.fname = path.basename(file.filename); post.size = file.data.length; fs.writeFileSync(path.join(UP, post.file), file.data); }
      else if (link) post.link = link; else return send(res, 400, { error: 'ارفع ملف صغير أو حط رابط مباشر.' });
      db.posts.push(post); save(); return send(res, 200, { ok: true }); }
    let m;
    if ((m = /^\/api\/posts\/(\w+)\/react$/.exec(p)) && req.method === 'POST') {
      if (!u) return send(res, 401, { error: 'سجّل دخول أولاً.' }); const post = db.posts.find(x => x.id === m[1]); if (!post) return send(res, 404, { error: 'غير موجود' });
      const t = JSON.parse((await body(req, 1000)).toString() || '{}').type; if (!['like', 'dislike', 'love'].includes(t)) return send(res, 400, { error: 'نوع غير صالح' });
      post.r = post.r || {}; post.r[u.id] === t ? delete post.r[u.id] : post.r[u.id] = t; save(); return send(res, 200, pub(post, u)); }
    if ((m = /^\/api\/posts\/(\w+)$/.exec(p)) && req.method === 'DELETE') {
      if (!u || u.role !== 'owner') return send(res, 403, { error: 'الحذف للأونر فقط.' }); const i = db.posts.findIndex(x => x.id === m[1]); if (i < 0) return send(res, 404, { error: 'غير موجود' });
      const [x] = db.posts.splice(i, 1); [x.cover, x.file].forEach(n => n && fs.rmSync(path.join(UP, n), { force: true })); save(); return send(res, 200, { ok: true }); }
    if (p === '/api/users' && req.method === 'GET') {
      if (!u || !['owner', 'assistant'].includes(u.role)) return send(res, 403, { error: 'ممنوع' });
      return send(res, 200, Object.values(db.users).map(x => ({ id: x.id, name: x.name, username: x.username, avatar: avatar(x), role: roleOf(x) }))); }
    if ((m = /^\/api\/users\/(\d+)\/role$/.exec(p)) && req.method === 'POST') {
      if (!u || !['owner', 'assistant'].includes(u.role)) return send(res, 403, { error: 'ممنوع' });
      const t = db.users[m[1]], role = JSON.parse((await body(req, 1000)).toString() || '{}').role;
      const allowed = Object.keys(RANKS).filter(k => k !== 'owner' && (u.role === 'owner' || k !== 'assistant'));
      if (!t || roleOf(t) === 'owner' || (u.role === 'assistant' && roleOf(t) === 'assistant') || !allowed.includes(role)) return send(res, 400, { error: 'ما تقدر تغيّر هذي الرتبة.' });
      t.role = role; save(); return send(res, 200, { ok: true }); }
    if ((m = /^\/download\/(\w+)$/.exec(p))) {
      if (!u) return send(res, 302, '', 'text/plain', { Location: '/?login=1' });
      const post = db.posts.find(x => x.id === m[1]); if (!post) return send(res, 404, 'غير موجود', 'text/plain; charset=utf-8');
      post.downloads = (post.downloads || 0) + 1; save();
      if (post.link) return send(res, 302, '', 'text/plain', { Location: post.link });
      return send(res, 200, fs.readFileSync(path.join(UP, post.file)), 'application/octet-stream', { 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(post.fname)}` }); }
    if ((m = /^\/files\/([\w.]+)$/.exec(p)) && fs.existsSync(path.join(UP, m[1])) && MIME[path.extname(m[1])]) return send(res, 200, fs.readFileSync(path.join(UP, m[1])), MIME[path.extname(m[1])], { 'Cache-Control': 'public, max-age=86400' });
    const f = path.join(__dirname, 'public', p === '/' ? 'index.html' : path.normalize(p).replace(/^(\.\.[\\/])+/, ''));
    if (f.startsWith(path.join(__dirname, 'public')) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream');
    send(res, 404, 'الصفحة غير موجودة', 'text/plain; charset=utf-8');
  } catch (e) { console.error(e); send(res, 500, { error: 'خطأ في السيرفر' }); }
}).listen(PORT, () => console.log('Mods Store → ' + BASE));
