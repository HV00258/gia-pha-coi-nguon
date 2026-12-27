/* Kho dữ liệu: lưu trên máy chủ của Artifact (db); khi không có thì lưu trong trình duyệt */
'use strict';
const COLS = ['members', 'events', 'chiefs', 'album', 'files', 'backups', 'config'], DATA = COLS.filter(c => c !== 'backups');
const DEFAULT_LISTS = {
  countries: ['Việt Nam', 'Hoa Kỳ', 'Pháp', 'Đức', 'Úc', 'Canada', 'Nhật Bản', 'Hàn Quốc', 'Séc', 'Ba Lan'],
  religions: ['Không', 'Phật giáo', 'Công giáo', 'Tin Lành', 'Cao Đài', 'Phật giáo Hòa Hảo', 'Hồi giáo', 'Tín ngưỡng dân gian'],
  nameTypes: ['Tên thường gọi', 'Tên húy', 'Tên tự', 'Tên hiệu', 'Tên thụy', 'Pháp danh', 'Tên thánh', 'Bí danh'],
  relations: ['Con đẻ', 'Con nuôi', 'Con riêng của vợ', 'Con riêng của chồng', 'Con thừa tự']
};
const S = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' ? String(v) : '';
const okId = s => /^[\w.-]{1,80}$/.test(s) && !/^\.+$/.test(s);
const okImg = s => typeof s === 'string' && (/^[\w-]{6,100}$/.test(s) || /^data:image\/(jpeg|png|webp);base64,/.test(s)) ? s : '';
function normMember(m) {
  return { id: S(m.id), name: S(m.name, 120).trim(), nameType: S(m.nameType), alias: S(m.alias), gender: ['Nam', 'Nữ'].includes(m.gender) ? m.gender : 'Không rõ', birth: parseDate(m.birth) ? fmtDate(parseDate(m.birth)) : '',
    status: ['Còn sống', 'Đã mất'].includes(m.status) ? m.status : 'Không rõ', death: parseDate(m.death) ? fmtDate(parseDate(m.death)) : '', gio: parseDM(m.gio) ? S(m.gio) : '', grave: S(m.grave),
    father: S(m.father), mother: S(m.mother), spouses: Array.isArray(m.spouses) ? m.spouses.filter(x => typeof x === 'string') : [], relation: S(m.relation), order: +m.order || 0, inClan: m.inClan !== false, gen: +m.gen || 0,
    hometown: S(m.hometown), address: S(m.address), phone: S(m.phone, 40), email: S(m.email, 120), job: S(m.job), education: S(m.education), country: S(m.country), religion: S(m.religion), photo: okImg(m.photo), bio: S(m.bio, 20000), ...(m.sample ? { sample: true } : {}) };
}
const store = {
  st: Object.fromEntries(COLS.map(c => [c, {}])), raw: {}, mode: 'loading', canWrite: true, canEdit: true, busy: 0, q: Promise.resolve(), undo: [], subs: new Set(), ver: 0, db: null, assets: null, dl: null, stale: false,
  sub: f => { store.subs.add(f); return () => store.subs.delete(f); }, snap: () => store.ver, emit() { this.ver++; this.subs.forEach(f => f()); },
  async start() {
    const use = n => window.claude?.use ? Promise.race([window.claude.use(n).catch(() => null), new Promise(r => setTimeout(r, 15000, null))]) : Promise.resolve(null);
    const [db, user] = await Promise.all([use('db'), use('user')]);
    use('downloads').then(d => { this.dl = d; this.emit(); }); use('assets').then(a => { this.assets = a; this.emit(); });
    if (!db) return this.local();
    this.db = db;
    if (user) { const [w, e] = await Promise.all([user.can('data.write').catch(() => null), user.canEdit().catch(() => null)]); this.canWrite = w !== false; this.canEdit = e !== false; }
    let left = new Set(COLS); const t = setTimeout(() => { this.stale = true; this.emit(); }, 10000);
    for (const c of COLS) db.collection(c).onSnapshot(s => {
      this.raw[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
      if (!s.metadata.fromCache) { left.delete(c); if (!left.size) { clearTimeout(t); this.stale = false; this.mode = 'db'; } }
      if (!this.busy) this.flush();
    }, e => { clearTimeout(t); this.err = e.code; this.canWrite = false; this.stale = true; if (this.mode === 'loading') this.mode = 'error'; this.emit(); });
  },
  local() {
    this.mode = 'local';
    for (const c of COLS) try { this.st[c] = JSON.parse(localStorage.getItem('coinguon.' + c)) || {}; } catch { this.st[c] = {}; }
    this.emit();
  },
  flush() { for (const c in this.raw) this.st[c] = this.raw[c]; this.st = { ...this.st }; this.emit(); },
  async write({ c, id, data }) {
    const ref = this.db.collection(c).doc(id);
    for (let i = 0; ; i++) try { return data ? await ref.set(data) : await ref.delete(); } catch (e) { if (i > 5 || !['resource_exhausted', 'unavailable'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** i + Math.random() * 300)); }
  },
  /* ops: [{c, id, data|null}] — áp dụng ngay trên màn hình, rồi ghi xuống kho; trả về false nếu lỗi */
  async commit(ops, label, o = {}) {
    if (!ops.length) return true;
    if (!this.canWrite) { toast('Bạn đang ở chế độ chỉ xem nên không thể thay đổi dữ liệu.', 'err'); return false; }
    if (this.mode === 'loading') { toast('Dữ liệu đang tải, hãy thử lại sau giây lát.', 'err'); return false; }
    ops = ops.map(x => ({ ...x, data: x.data ? JSON.parse(JSON.stringify(x.data)) : null }));
    const inv = ops.map(({ c, id }) => ({ c, id, data: this.st[c][id] || null })).reverse(), before = this.st, next = { ...this.st };
    for (const { c, id, data } of ops) { if (next[c] === before[c]) next[c] = { ...next[c] }; data ? next[c][id] = data : delete next[c][id]; }
    if (this.mode === 'local') try { for (const c of new Set(ops.map(x => x.c))) localStorage.setItem('coinguon.' + c, JSON.stringify(next[c])); }
      catch { for (const c of new Set(ops.map(x => x.c))) try { localStorage.setItem('coinguon.' + c, JSON.stringify(before[c])); } catch { } toast('Trình duyệt đã hết chỗ hoặc không cho lưu dữ liệu.', 'err'); return false; }
    this.st = next; let ok = true;
    if (!o.noUndo) { this.undo.push({ inv, label }); if (this.undo.length > 30) this.undo.shift(); }
    if (this.mode === 'db') {
      this.busy++; this.emit();
      const job = this.q.then(async () => { if (this.db.batch) return this.db.batch(ops); const L = [...ops], worker = async () => { while (L.length) await this.write(L.shift()); }; const r = await Promise.allSettled(Array.from({ length: Math.min(5, ops.length) }, worker)); const f = r.find(x => x.status === 'rejected'); if (f) throw f.reason; });
      this.q = job.catch(() => { });
      try { await job; } catch (e) { ok = false; if (!o.noUndo) this.undo = this.undo.filter(u => u.inv !== inv); if (e.code === 'invalid_argument') this.canWrite = this.canEdit; toast(e.code === 'quota_exceeded' ? 'Kho dữ liệu đã đầy, chưa lưu được.' : 'Chưa lưu được thay đổi. Hãy kiểm tra mạng hoặc quyền chỉnh sửa rồi thử lại.', 'err'); }
      if (!--this.busy) this.flush();
    } else this.emit();
    if (ok && label && !o.quiet) toast(label, 'ok', !o.noUndo);
    return ok;
  },
  async undoLast() { const u = this.undo.pop(); if (!u) return toast('Không có thao tác nào để hoàn tác.'); await this.commit(u.inv, 'Đã hoàn tác: ' + u.label, { noUndo: true }); },
  lists() { return { ...DEFAULT_LISTS, ...(this.st.config.lists || {}) }; },
  dump() { return { app: 'gia-pha-coi-nguon', version: 1, createdAt: new Date().toISOString(), data: Object.fromEntries(DATA.map(c => [c, Object.fromEntries(Object.entries(this.st[c]).filter(([k]) => !(c === 'config' && k === 'account')))])) }; },
  async backup(desc, kind = 'Thủ công') {
    const txt = JSON.stringify(this.dump()), id = uid('b'), n = 40000, parts = []; for (let i = 0; i < txt.length; i += n) parts.push(txt.slice(i, i + n));
    const meta = { id, version: 'Bản sao ' + (Math.max(0, ...Object.values(this.st.backups).map(b => +(b.version || '').match(/\d+/)?.[0] || 0)) + 1), desc, kind, at: Date.now(), size: new Blob([txt]).size, parts: parts.length, members: Object.keys(this.st.members).length };
    if (this.mode === 'local') meta.body = txt;
    else { if (!this.canWrite) { toast('Bạn đang ở chế độ chỉ xem.', 'err'); return false; } this.busy++; try { for (let i = 0; i < parts.length; i++) await this.write({ c: `backups/${id}/parts`, id: 'p' + i, data: { t: parts[i] } }); } catch { toast('Chưa sao lưu được. Hãy thử lại.', 'err'); return false; } finally { if (!--this.busy) this.flush(); } }
    return this.commit([{ c: 'backups', id, data: meta }], 'Đã sao lưu dữ liệu', { noUndo: true, quiet: kind !== 'Thủ công' });
  },
  async readBackup(b) {
    if (b.body) return b.body; let t = '';
    for (let i = 0; i < b.parts; i++) { const s = await this.db.doc(`backups/${b.id}/parts/p${i}`).get(); if (!s.exists) throw new Error('Bản sao lưu bị thiếu dữ liệu.'); t += s.data().t; } return t;
  },
  async delBackup(b) { if (await this.commit([{ c: 'backups', id: b.id, data: null }], 'Đã xóa bản sao lưu', { noUndo: true }) && this.mode === 'db') for (let i = 0; i < b.parts; i++) this.write({ c: `backups/${b.id}/parts`, id: 'p' + i, data: null }).catch(() => { }); },
  /* Thay toàn bộ dữ liệu bằng nội dung một bản sao lưu */
  parse(txt) {
    let j; try { j = JSON.parse(txt); } catch { throw new Error('Tệp không phải JSON hợp lệ.'); }
    if (j?.app !== 'gia-pha-coi-nguon' || typeof j.data?.members !== 'object') throw new Error('Đây không phải tệp sao lưu của ứng dụng này.');
    const out = {};
    for (const c of DATA) { out[c] = {}; for (const [k, v] of Object.entries(j.data[c] || {})) if (okId(k) && v && typeof v === 'object' && !Array.isArray(v) && !(c === 'config' && k === 'account')) out[c][k] = c === 'members' ? normMember({ ...v, id: k }) : v; }
    return out;
  },
  replaceOps(d) {
    const ops = [];
    for (const c of DATA) if (d[c]) { for (const [id, v] of Object.entries(d[c])) if (JSON.stringify(v) !== JSON.stringify(this.st[c][id])) ops.push({ c, id, data: v }); for (const id in this.st[c]) if (!d[c][id] && !(c === 'config' && id === 'account')) ops.push({ c, id, data: null }); }
    return ops;
  },
  async save(filename, data) {
    if (window.DESKTOP?.web) return window.DESKTOP.offer(filename, data);
    if (window.DESKTOP?.mobile) { const b = data instanceof Blob ? data : new Blob([data]); return window.Native.save(filename, (await toDataURL(b)).split(',')[1]); }
    if (this.dl) try { await this.dl.save({ filename, data }); return toast('Đã xuất tệp ' + filename, 'ok'); } catch (e) { return e.code === 'declined' ? undefined : toast(e.code === 'rate_limited' ? 'Đang có một yêu cầu tải khác. Hãy thử lại sau ít giây.' : 'Không lưu được tệp ở chế độ xem này. Hãy mở ứng dụng trong trình duyệt.', 'err'); }
    if (window.claude?.use && !window.DESKTOP) return toast('Chế độ xem này không cho tải tệp. Hãy mở ứng dụng trên claude.ai.', 'err');
    const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); toast(window.DESKTOP ? `Đã lưu ${filename} vào thư mục Tải xuống` : 'Đã xuất tệp ' + filename, 'ok');
  }
};
async function shrink(file, max, q = .85) {
  let img; const u = URL.createObjectURL(file); try { img = new Image(); img.src = u; await img.decode(); } catch { throw new Error('Không đọc được ảnh này. Hãy dùng JPG, PNG hoặc WebP.'); }
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, img.width * k); c.height = Math.max(1, img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return new Promise(r => c.toBlob(r, 'image/jpeg', q));
}
const toDataURL = b => new Promise((r, f) => { const x = new FileReader(); x.onload = () => r(x.result); x.onerror = f; x.readAsDataURL(b); });
async function putImage(file, max) {
  if (store.mode === 'local') return toDataURL(await shrink(file, Math.min(max, 700), .75));
  if (!store.assets) throw new Error('Tài khoản này không có quyền tải ảnh lên (cần quyền Người chỉnh sửa).');
  return (await store.assets.upload(await shrink(file, max))).id;
}
const BLOB = window.DESKTOP?.web ? '_blob/' : '/_blob/';
const imgSrc = p => !p ? '' : p.startsWith('data:image/') ? p : BLOB + encodeURIComponent(p) + (window.DESKTOP?.got?.[p] ? '?1' : '');
async function hashPw(pw, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
