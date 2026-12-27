/* Bản máy tính: kho dữ liệu trên ổ đĩa, kích hoạt bản quyền, cập nhật */
'use strict';
{
  const D = window.DESKTOP, api = async (p, body) => {
    if (D.web) return D.webApi(p, body); let r; if (D.mobile) { await new Promise(f => setTimeout(f)); const s = window.Native.call('/api/' + p, body === undefined ? null : JSON.stringify(body)), c = +s.slice(0, 3), j = JSON.parse(s.slice(4)); if (c !== 200) throw Object.assign(new Error(j.error), { code: c === 403 ? 'license' : 'failed' }); return j; }
    try { r = await fetch('/api/' + p, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Ứng dụng chưa phản hồi. Hãy đóng và mở lại.'); }
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { code: r.status === 403 ? 'license' : 'failed' }); return j;
  };
  /* ---- Kho dữ liệu ---- */
  let docs = null, loading; const subs = [], load = () => loading ||= api('db').then(j => docs = new Map(Object.entries(j)), e => { loading = null; throw e; });
  const isIn = (c, k) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/');
  const fire = c => subs.filter(s => s.c === c).forEach(s => s.f({ docs: [...docs].filter(([k]) => isIn(c, k)).map(([k, v]) => ({ id: k.split('/').pop(), exists: true, data: () => v })), metadata: { fromCache: false } }));
  const rawBatch = async (ops, quiet) => { if (!ops.length) return; await load(); await api('db', { ops: ops.map(o => ({ p: o.c + '/' + o.id, d: o.data ? JSON.stringify(o.data) : null })) }); for (const o of ops) o.data ? docs.set(o.c + '/' + o.id, o.data) : docs.delete(o.c + '/' + o.id); if (!quiet) new Set(ops.map(o => o.c)).forEach(fire); };
  /* Mọi lần ghi xếp hàng lần lượt để phần đồng bộ không chen ngang */
  let line = Promise.resolve(); const lock = fn => { const p = line.then(fn); line = p.catch(() => { }); return p; };
  const batch = ops => lock(async () => { await load(); await rawBatch(ops.concat(D.track ? D.track(ops) : [])); });
  D.core = { api, load, lock, rawBatch, docs: () => docs, isIn };
  const doc = p => { const i = p.lastIndexOf('/'), c = p.slice(0, i), id = p.slice(i + 1); return { set: data => batch([{ c, id, data }]), delete: () => batch([{ c, id, data: null }]), get: async () => { await load(); return { id, exists: docs.has(p), data: () => docs.get(p) }; } }; };
  const db = { batch, doc, collection: c => ({ doc: id => doc(c + '/' + id), onSnapshot: (f, err) => { subs.push({ c, f }); load().then(() => fire(c), e => err?.(e)); } }) };
  const b64 = async b => (await toDataURL(b)).split(',')[1], EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf' }, OKX = ['png', 'jpg', 'webp', 'gif', 'pdf', 'txt', 'csv', 'md', 'docx', 'xlsx', 'pptx'];
  const assets = {
    upload: async f => { const n = (f.name || '').split('.').pop().toLowerCase(), ext = EXT[f.type] || (n === 'jpeg' ? 'jpg' : n); if (!OKX.includes(ext)) throw Object.assign(new Error('Loại tệp chưa được hỗ trợ.'), { code: 'unsupported_type' }); const r = await api('blob', { ext, b64: await b64(f) }); return { id: r.id, url: BLOB + r.id, sizeBytes: r.size }; },
    delete: id => { D.blobGone?.(id); return api('blob-delete', { id }); }
  };
  window.claude = { use: async n => ({ db, assets, user: { can: async () => true, canEdit: async () => true } })[n] || null };
  /* ---- Tệp sao lưu có kèm ảnh, tài liệu ---- */
  D.fullDump = async () => { const o = store.dump(), s = store.st, ids = new Set([...Object.values(s.members).map(m => m.photo), ...Object.values(s.album).map(a => a.src), ...Object.values(s.files).map(f => f.src)].filter(x => x && !x.startsWith('data:'))); o.blobs = {}; for (const id of ids) { const r = await fetch(BLOB + id); if (r.ok) o.blobs[id] = await b64(await r.blob()); } D.exported?.(); return o; };
  D.putBlobs = async txt => { const b = JSON.parse(txt).blobs || {}; for (const id in b) await api('blob', { id, b64: String(b[id]) }); };

  /* ---- Bản quyền ---- */
  const copy = async (t, el) => { if (D.mobile) window.Native.copy(t); else try { await navigator.clipboard.writeText(t); } catch { const s = getSelection(); s.selectAllChildren(el); document.execCommand('copy'); } toast('Đã sao chép mã máy', 'ok'); };
  const vn = d => d ? d.replace(/-/g, '/') : 'vĩnh viễn', left = l => { const o = parseDate(l.end); return o ? Lunar.jd(o.d, o.m, o.y) - (t => Lunar.jd(t.d, t.m, t.y))(today()) : null; };
  function Machine({ l }) { const r = useRef(); return html`<div><p>Mã máy của bạn:</p><div className="mcode" id="ma-may" ref=${r}>${l.machine}</div><p style=${{ textAlign: 'center', marginTop: 8 }}><button type="button" className="btn" onClick=${() => copy(l.machine, r.current)}>Sao chép mã máy</button></p></div>`; }
  function CodeForm({ done, label = 'KÍCH HOẠT' }) {
    const [v, s] = useState(''), [e, se] = useState(''), [b, sb] = useState(false);
    return html`<form className="stack-v" style=${{ padding: 0 }} onSubmit=${async x => { x.preventDefault(); if (!v.trim()) return se('Hãy dán mã kích hoạt vào đây'); sb(true); try { const l = await api('activate', { code: v }); D.lic = l; done(l); } catch (y) { se(y.message); } sb(false); }}><${F} l="Mã kích hoạt" id="ma-kich-hoat" area rows=${4} v=${v} set=${x => { s(x); se(''); }} err=${e} placeholder="Dán toàn bộ mã nhận được" spellCheck=${false} /><button className="btn pri" style=${{ minHeight: 46 }} disabled=${b}>${b ? 'Đang kiểm tra…' : label}</button></form>`;
  }
  function Activate({ lic, done }) {
    const exp = async () => { try { await load(); for (const c of COLS) store.st[c] = Object.fromEntries([...docs].filter(([k]) => isIn(c, k)).map(([k, v]) => [k.split('/').pop(), v])); await store.save(`gia-pha-${fmtDate(today())}.json`, JSON.stringify(await D.fullDump())); } catch (e) { toast(e.message, 'err'); } };
    return html`<div className="login"><div className="win"><header>Gia Phả Cội Nguồn - Kích hoạt phần mềm</header><${Art} cls="art" /><div className="stack-v" style=${{ padding: 16 }}><h1 style=${{ fontSize: 26, fontWeight: 400, textAlign: 'center' }}>Kích hoạt phần mềm</h1>${lic.expired ? html`<p role="alert"><b>Mã kích hoạt đã hết hạn ngày ${vn(lic.end)}.</b> Dữ liệu gia phả vẫn còn nguyên. Gửi mã máy cho người cung cấp phần mềm để gia hạn.</p>` : html`<p>Gửi mã máy dưới đây cho người cung cấp phần mềm để nhận mã kích hoạt. Mã chỉ dùng được trên máy này.</p>`}<${Machine} l=${lic} /><${CodeForm} done=${done} />${lic.expired && html`<button className="btn" onClick=${exp}>Tải tệp sao lưu dữ liệu</button>`}</div></div></div>`;
  }
  D.License = ({ close }) => { const [l, s] = useState(D.lic), n = left(l); return html`<${Dialog} title="Bản quyền phần mềm" onClose=${close}><div className="stack-v"><p>Tình trạng: <b>đã kích hoạt</b>, hạn dùng <b>${vn(l.end)}</b>${n != null ? ` (còn ${n} ngày)` : ''}. Số giấy phép: ${l.serial}. Phiên bản ${l.version}.</p>${D.sync?.on && html`<p><button className="btn pri" onClick=${() => { close(); open('join'); }}>Dùng chung với điện thoại, máy tính khác</button></p>`}<${Machine} l=${l} /><details><summary>Nhập mã mới để gia hạn</summary><div><${CodeForm} label="CẬP NHẬT MÃ" done=${x => { s(x); toast('Đã cập nhật bản quyền, hạn dùng ' + vn(x.end), 'ok'); }} /></div></details></div><//>`; };

  /* ---- Cập nhật ---- */
  let timer, asked = '';
  const poll = async (p = 'update', body) => { clearTimeout(timer); try { D.up = await api(p, body); } catch (e) { D.up = { ...D.up, state: 'idle', error: e.message }; } store.emit(); if (['checking', 'downloading'].includes(D.up.state)) timer = setTimeout(poll, 500); else if (D.up.next && asked !== D.up.next.version && document.querySelector('.app')) { if (!document.querySelector('dialog[open]')) { asked = D.up.next.version; open('update'); } } };
  D.Update = () => {
    useStore(); const u = D.up || { state: 'idle', error: 'Chưa kiểm tra bản mới.' }, n = u.next;
    return html`<div className="stack-v"><p>Phiên bản đang dùng: <b>${D.lic.version}</b></p>
      ${n ? html`<div className="stack-v"><p><b style=${{ fontSize: 19 }}>Có bản cập nhật ${n.version}</b>${n.date ? ` (${n.date})` : ''}</p>${n.notes && html`<p className="prose">${n.notes}</p>`}
        ${u.state === 'downloading' ? html`<div><p>Đang tải… ${u.pct}%</p><div className="bar"><i style=${{ width: u.pct + '%' }}></i></div></div>` : u.state === 'ready' ? html`<div className="stack-v"><p>Đã tải xong. ${D.web ? 'Ứng dụng sẽ mở lại bằng bản mới.' : D.mobile ? 'Android sẽ hỏi bạn xác nhận trước khi cài.' : 'Ứng dụng sẽ đóng, tự cài rồi mở lại.'} Dữ liệu được giữ nguyên.</p><button className="btn pri" onClick=${async () => { if (store.busy) return toast('Đang lưu dữ liệu, hãy thử lại sau giây lát.'); try { await api('update/install', {}); } catch (e) { toast(e.message, 'err'); } }}>${D.web ? 'Dùng bản mới' : D.mobile ? 'Cài đặt' : 'Cài đặt và mở lại'}</button></div>` : html`<button className="btn pri" onClick=${() => poll('update/download', {})}>Cập nhật ngay</button>`}</div>`
      : html`<p>${u.state === 'checking' ? 'Đang kiểm tra bản mới…' : u.error ? '' : 'Bạn đang dùng phiên bản mới nhất.'}</p>`}
      ${u.error && html`<p role="alert">${u.error}</p>`}${!n && html`<p><button className="btn" disabled=${u.state === 'checking'} onClick=${() => poll('update/check', { force: true })}>Kiểm tra lại</button></p>`}</div>`;
  };
  /* Nút Quay lại của điện thoại: đóng hộp thoại, menu, về trang đầu, rồi mới thoát */
  D.back = () => { const d = [...document.querySelectorAll('dialog[open]')].pop(), m = document.querySelector('.shade'); if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return 'stay'; } if (m) { m.click(); return 'stay'; } if (document.querySelector('.app') && HOT.page !== 'tree') { nav('tree'); return 'stay'; } return 'exit'; };
  /* ---- Khởi động ---- */
  D.Activate = Activate; D.CodeForm = CodeForm; D.Machine = Machine; D.vn = vn; D.left = left;
  D.boot = async start => {
    if (D.mobile && !HTMLElement.prototype.showPopover) return void (document.getElementById('root').textContent = 'Thành phần hiển thị web của máy đã cũ. Hãy cập nhật "Android System WebView" và Chrome trong CH Play rồi mở lại.');
    const box = document.getElementById('root'), go = l => { D.lic = l; start({}); D.sync?.start(); const n = l.lease ? null : left(l); setTimeout(() => { if (n != null && n <= 15) toast(`Bản quyền còn ${n} ngày. Hãy liên hệ người cung cấp để gia hạn.`, 'err'); poll('update/check', { force: false }); }, 2500); setInterval(() => poll('update/check', { force: false }), 36e5); };
    try { let l = await api('license'); if (!l.ok && D.sync) l = await D.sync.refresh(l); if (l.ok) return go(l); const r = ReactDOM.createRoot(box); r.render(html`<div style=${{ height: '100%' }}><${D.sync?.on ? D.sync.Start : Activate} lic=${l} done=${x => { r.unmount(); loading = null; go(x); }} /><${Toaster} /></div>`); }
    catch (e) { box.textContent = e.message; }
  };
}
