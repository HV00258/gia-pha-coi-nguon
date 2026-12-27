/* Bản web cho iPhone: dữ liệu trong IndexedDB của máy, chạy không cần mạng, kiểm tra mã kích hoạt */
'use strict';
{
  const D = window.DESKTOP, A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', T = new TextEncoder(), VERSION = '1.1.0';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), isMac = !ios && /Mac/.test(navigator.platform), installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const fail = (m, c = 400) => { throw Object.assign(new Error(m), { code: c === 403 ? 'license' : 'failed' }); };
  const enc = d => { let b = 0, n = 0, s = ''; for (const x of d) { b = b << 8 | x; n += 8; while (n >= 5) { s += A[b >> n - 5 & 31]; n -= 5; } b &= (1 << n) - 1; } return n ? s + A[b << 5 - n & 31] : s; };
  const dec = s => { const r = []; let b = 0, n = 0; for (let c of s.toUpperCase().replace(/[\s\-–—\u200b]/g, '')) { c = c === 'O' ? '0' : c === 'I' || c === 'L' ? '1' : c; const v = A.indexOf(c); if (v < 0) return null; b = b << 5 | v; n += 5; if (n >= 8) { r.push(b >> n - 8 & 255); n -= 8; } b &= (1 << n) - 1; } return new Uint8Array(r); };
  const group = s => s.match(/.{1,5}/g).join('-'), sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b)), eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  /* ---- IndexedDB ---- */
  let dbp; const idb = () => dbp ||= new Promise((r, f) => { const q = indexedDB.open('coinguon', 1); q.onupgradeneeded = () => ['docs', 'blobs', 'meta'].forEach(s => q.result.createObjectStore(s)); q.onsuccess = () => r(q.result); q.onerror = () => { dbp = null; f(new Error('Không mở được bộ nhớ của điện thoại. Hãy tắt chế độ duyệt web riêng tư.')); }; });
  const tx = async (st, mode, fn) => { const d = await idb(); return new Promise((r, f) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => r(q?.result); t.onerror = t.onabort = () => f(new Error('Không ghi được dữ liệu. Hãy kiểm tra dung lượng trống của điện thoại.')); }); };
  const get = (s, k) => tx(s, 'readonly', o => o.get(k)), put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k));

  /* ---- Bản quyền ---- */
  let machine; const mac = () => machine ||= (async () => { let id = await get('meta', 'may'); if (!id) { id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); await put('meta', 'may', id); } return (await sha(T.encode('COINGUON-MAY\nWEB:' + id))).slice(0, 8); })();
  const dayNo = () => { const t = new Date(); return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2020, 0, 1)) / 864e5); }, vn = (n, s) => { const t = new Date(Date.UTC(2020, 0, 1 + n)); return [pad(t.getUTCDate()), pad(t.getUTCMonth() + 1), t.getUTCFullYear()].join(s); };
  const now = async () => { const t = dayNo(), s = await get('meta', 'moc'); if (s > t + 1) return s; if (!(s >= t)) await put('meta', 'moc', t); return t; };
  const check = async code => {
    const d = dec(String(code)); if (!d || d.length !== 81) fail('Mã kích hoạt chưa đủ hoặc có ký tự lạ. Hãy sao chép lại toàn bộ mã.');
    const p = d.slice(0, 17), sv = window.COINGUON_SERVER, srv = p[0] === 3 && !!sv.x, k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', ...(srv ? { x: sv.x, y: sv.y } : window.COINGUON_KEY) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if ((p[0] !== 1 && !srv) || !await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, d.slice(17), new Uint8Array([...T.encode('COINGUON-LIC\n'), ...p]))) fail('Mã kích hoạt không hợp lệ.');
    if (!eq(p.slice(1, 9), await mac())) fail('Mã này được cấp cho một máy khác. Hãy gửi đúng mã máy đang hiện ở trên.');
    const end = p[9] << 8 | p[10]; return { end, lease: srv, serial: [...p.slice(13)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(), expired: end > 0 && await now() > end };
  };
  let cur; const current = async () => { if (cur !== undefined && !(cur?.end && dayNo() > cur.end)) return cur; const c = await get('meta', 'ma'); try { cur = c ? await check(c) : null; } catch { cur = null; } return cur; };
  const lic = async l => { const m = await mac(); return { ok: !!l && !l.expired, expired: !!l?.expired, lease: !!l?.lease, machine: group(enc(m) + enc(await sha(m)).slice(0, 2)), end: l?.end ? vn(l.end, '-') : '', serial: l?.serial || '', version: VERSION }; };
  const need = async w => { const l = await current(); if (!l || (w && l.expired)) fail('Ứng dụng chưa được kích hoạt.', 403); };

  /* ---- Cập nhật: phiên bản mới nằm trong service worker mới ---- */
  let reg; const up = { version: VERSION, state: 'idle', pct: 0, error: '', next: null, at: 0 }, newer = (a, b) => { a = a.split('.').map(Number); b = b.split('.').map(Number); const i = a.findIndex((x, i) => x !== b[i]); return i >= 0 && a[i] > b[i]; };
  const upCheck = async force => {
    if (up.state !== 'idle' || (!force && Date.now() - up.at < 36e5 * 3)) return; up.state = 'checking'; up.error = '';
    (async () => { try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; const j = await r.json(); up.at = Date.now(); up.next = newer(j.version, VERSION) ? { version: String(j.version), notes: String(j.notes), date: String(j.date) } : null; } catch { up.error = 'Chưa kết nối được máy chủ cập nhật. Hãy kiểm tra mạng.'; } up.state = 'idle'; })();
  };
  const upLoad = async () => { if (up.state !== 'idle') return; up.state = 'downloading'; up.pct = 30; up.error = ''; (async () => { try { await reg.update(); for (let i = 0; i < 120 && !reg.waiting; i++) { up.pct = Math.min(95, 30 + i); await new Promise(r => setTimeout(r, 500)); } if (!reg.waiting) throw 0; up.state = 'ready'; } catch { up.state = 'idle'; up.error = 'Chưa tải được bản mới. Hãy thử lại sau ít phút.'; } })(); };

  /* ---- Các lệnh giống bản Windows và Android ---- */
  const OK = /^[A-Za-z0-9]{8,40}-(png|jpg|webp|gif|pdf|txt|csv|md|docx|xlsx|pptx)$/, unb64 = async s => { const b = atob(s), r = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; };
  D.webApi = async (p, b) => {
    switch (p) {
      case 'license': return lic(await current());
      case 'activate': { const l = await check(b.code); if (l.expired) fail(`Mã kích hoạt này đã hết hạn ngày ${vn(l.end, '/')}.`); await put('meta', 'ma', b.code); cur = l; navigator.storage?.persist?.().catch(() => { }); return lic(l); }
      case 'deactivate': await tx('meta', 'readwrite', o => { o.delete('ma'); }); cur = null; return lic(null);
      case 'db': {
        if (!b) { await need(); const d = await idb(); return new Promise((r, f) => { const o = {}, q = d.transaction('docs').objectStore('docs').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return r(o); try { o[c.key] = JSON.parse(c.value); } catch { } c.continue(); }; q.onerror = () => f(new Error('Không đọc được dữ liệu trên điện thoại.')); }); }
        await need(true); await tx('docs', 'readwrite', o => { for (const x of b.ops) x.d === null ? o.delete(x.p) : o.put(x.d, x.p); }); return { ok: true };
      }
      case 'blob': { await need(true); const id = b.id || [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('') + '-' + b.ext; if (!OK.test(id)) fail('Loại tệp này chưa được hỗ trợ.'); const d = await unb64(b.b64); if (d.length > 33554432) fail('Tệp lớn hơn 32 MB.'); await put('blobs', id, d.buffer); return { id, size: d.length }; }
      case 'blob-delete': await need(true); await tx('blobs', 'readwrite', o => { o.delete(String(b.id)); }); return { ok: true };
      case 'update': return { ...up };
      case 'update/check': await upCheck(b.force); return { ...up };
      case 'update/download': await upLoad(); return { ...up };
      case 'update/install': if (!reg.waiting) fail('Bản cập nhật chưa sẵn sàng.'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage('doi-ban'); return { ok: true };
    } fail('Không có chức năng này.');
  };

  /* ---- Lưu, chia sẻ và mở tệp bằng bảng chia sẻ của iPhone ---- */
  const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', pdf: 'application/pdf', json: 'application/json', csv: 'text/csv', txt: 'text/plain', md: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
  D.offer = (name, data) => { const f = new File([data], name, { type: MIME[name.split('.').pop()] || 'application/octet-stream' }); open('offer', { f }); };
  D.Offer = ({ f, close }) => {
    const can = !!navigator.canShare?.({ files: [f] }), down = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); close(); };
    const share = async () => { try { await navigator.share({ files: [f] }); close(); } catch (e) { if (e.name !== 'AbortError') toast('Chưa chia sẻ được tệp. Hãy thử "Tải xuống".', 'err'); } };
    return html`<${Dialog} title="Tệp đã sẵn sàng" onClose=${close}><div className="stack-v"><p><b style=${{ overflowWrap: 'anywhere' }}>${f.name}</b><br/><span className="muted">${kb(f.size)}</span></p>${can && html`<button className="btn pri" onClick=${share}>Lưu hoặc chia sẻ</button><p className="muted">Trong bảng hiện ra, chọn "Lưu vào Tệp" để cất trên iPhone, hoặc chọn Zalo, Mail để gửi đi.</p>`}<button className="btn" onClick=${down}>Tải xuống</button></div><//>`;
  };
  addEventListener('click', async e => { const a = e.target.closest?.('a[href^="_blob/"]'); if (!a) return; e.preventDefault(); try { const id = a.getAttribute('href').slice(6), r = await fetch(BLOB + id), ext = id.split('-').pop(), n = a.textContent.replace(/\.[a-z0-9]{2,4}$/i, ''); if (!r.ok) throw 0; D.offer(n + '.' + ext, await r.blob()); } catch { toast('Không tìm thấy tài liệu.', 'err'); } }, true);

  /* ---- Nhắc sao lưu, vì iPhone có thể xóa dữ liệu web khi gỡ ứng dụng ---- */
  D.exported = () => put('meta', 'sao-luu', dayNo()).catch(() => { });
  const remind = async () => { const s = await get('meta', 'sao-luu'), t = dayNo(); if (s === undefined) return put('meta', 'sao-luu', t); if (t - s >= 30 && Object.keys(store.st.members).length && document.querySelector('.app')) { toast('Đã hơn 30 ngày chưa tải tệp sao lưu. Vào Hệ thống → Tải tệp sao lưu.', 'err'); } };

  /* ---- Hướng dẫn thêm vào màn hình chính ---- */
  const Share = () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="biểu tượng Chia sẻ"><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>`;
  const Guide = ({ go }) => html`<div className="login"><div className="win"><header>Gia Phả Cội Nguồn</header><${Art} cls="art" /><div className="stack-v" style=${{ padding: 16 }}><h1 style=${{ fontSize: 25, fontWeight: 500, textAlign: 'center' }}>${isMac ? 'Thêm ứng dụng vào Dock' : 'Thêm ứng dụng vào màn hình chính'}</h1>
    ${ios ? html`<ol className="steps"><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút Chia sẻ <${Share} /> trên thanh công cụ. Nếu không thấy, bấm nút ba chấm trước.</li><li>Chọn <b>Thêm vào MH chính</b> (Add to Home Screen), rồi bấm <b>Thêm</b>.</li><li>Mở biểu tượng <b>Gia Phả</b> trên màn hình chính và kích hoạt ở đó.</li></ol><p className="muted">Hãy kích hoạt trong ứng dụng ở màn hình chính. Dữ liệu trong Safari và trong ứng dụng là hai nơi khác nhau.</p>`
      : isMac ? html`<ol className="steps"><li>Mở trang này bằng <b>Safari</b> (macOS Sonoma 14 trở lên).</li><li>Trên thanh menu, chọn <b>Tệp</b> (File), rồi <b>Thêm vào Dock</b> (Add to Dock).</li><li>Mở biểu tượng <b>Gia Phả</b> trong Dock và đăng nhập ở đó.</li></ol><p className="muted">Dùng Chrome hoặc Edge thì bấm biểu tượng cài đặt ở cuối thanh địa chỉ.</p><button className="btn" onClick=${go}>Vẫn dùng trên trình duyệt này</button>`
      : html`<p>Trang này dành cho iPhone, iPad và máy Mac. Với máy tính Windows và điện thoại Android, hãy hỏi người cung cấp để nhận bộ cài riêng, chạy ổn định hơn.</p><button className="btn" onClick=${go}>Vẫn dùng trên trình duyệt này</button>`}</div></div></div>`;
  const boot = D.boot;
  D.boot = async start => {
    const box = document.getElementById('root');
    if (!window.isSecureContext || !crypto?.subtle || !('serviceWorker' in navigator) || !HTMLDialogElement?.prototype.showModal) return void (box.innerHTML = '<div class="boot"><b>Gia Phả Cội Nguồn</b><span>Trình duyệt này đã cũ hoặc đang ở chế độ riêng tư. Hãy cập nhật iOS (từ 15.4) và mở bằng Safari.</span></div>');
    try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); if (!navigator.serviceWorker.controller) await Promise.race([new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 15000))]); } catch { if (!navigator.serviceWorker.controller) return void (box.innerHTML = '<div class="boot"><b>Gia Phả Cội Nguồn</b><span>Chưa tải xong ứng dụng. Hãy kiểm tra mạng rồi mở lại.</span></div>'); }
    const go = () => { setTimeout(remind, 9000); boot(start); }; if (installed) return go();
    const r = ReactDOM.createRoot(box); r.render(html`<${Guide} go=${() => { r.unmount(); go(); }} />`);
  };
}
