/* Thành phần giao diện dùng chung */
'use strict';
const tag = htm.bind(React.createElement), html = (...a) => { const r = tag(...a); return Array.isArray(r) ? React.createElement(React.Fragment, null, ...r) : r; }; // mẫu nhiều gốc → Fragment
const { useState, useEffect, useMemo, useRef, useSyncExternalStore } = React;
const useStore = () => { useSyncExternalStore(store.sub, store.snap); return store.st; };
const HOT = { page: 'tree', arg: null, dlg: [], d: {} }; // trạng thái giữ lại khi trang cập nhật bản mới
function useDraft(key, init) { const [v, set] = useState(() => HOT.d[key] ?? (typeof init === 'function' ? init() : init)); useEffect(() => { HOT.d[key] = v; }, [v]); useEffect(() => () => { delete HOT.d[key]; }, []); return [v, set]; }
const pref = { get(k, d) { try { return JSON.parse(localStorage.getItem('coinguon.pref.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('coinguon.pref.' + k, JSON.stringify(v)); } catch { } } };

/* Thông báo và hộp xác nhận */
let setToast = () => { }, setAsk = () => { };
const toast = (text, kind = '', undo = false) => setToast({ text, kind: kind === 'err' ? 'err' : '', undo, n: Math.random() });
const ask = o => new Promise(r => setAsk({ ...o, done: v => { setAsk(null); r(v); } }));
const POP = !!HTMLElement.prototype.showPopover; // iOS 16 trở về trước chưa có popover
function Toaster() {
  const [t, s] = useState(null), ref = useRef(); setToast = s;
  useEffect(() => { const e = ref.current; if (!t) return; if (!POP) { const x = setTimeout(() => s(null), t.undo || t.kind ? 7000 : 3500); return () => clearTimeout(x); } try { e.hidePopover(); } catch { } try { e.showPopover(); } catch { } const x = setTimeout(() => { try { e.hidePopover(); } catch { } s(null); }, t.undo || t.kind ? 7000 : 3500); return () => clearTimeout(x); }, [t]);
  if (!POP) return t && ReactDOM.createPortal(html`<div id="toast" role="status" className=${t.kind} style=${{ zIndex: 99 }}><div className="t"><span>${t.text}</span>${t.undo && html`<button onClick=${() => { s(null); store.undoLast(); }}>Hoàn tác</button>`}</div></div>`, [...document.querySelectorAll('dialog[open]')].pop() || document.body);
  return html`<div id="toast" popover="manual" role="status" ref=${ref} className=${t?.kind || ''}>${t && html`<div className="t"><span>${t.text}</span>${t.undo && html`<button onClick=${() => { s(null); ref.current.hidePopover?.(); store.undoLast(); }}>Hoàn tác</button>`}</div>`}</div>`;
}
function Dialog({ title, onClose, children, foot, w = 560 }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.open && d.close(); }, []);
  return html`<dialog ref=${ref} style=${{ '--w': w + 'px' }} aria-label=${title} onCancel=${e => { e.preventDefault(); if (e.target === ref.current) onClose(); }}>
    <div className="dh"><h2>${title}</h2><button className="ib" aria-label="Đóng" onClick=${onClose}><${Ic} n="x" /></button></div>
    <div className="db">${children}</div>${foot && html`<div className="df">${foot}</div>`}</dialog>`;
}
function Asker() {
  const [a, s] = useState(null); setAsk = s; if (!a) return null;
  return html`<${Dialog} key=${a.title} title=${a.title} w=${440} onClose=${() => a.done(false)} foot=${html`<button className="btn" onClick=${() => a.done(false)}>Hủy</button><button className=${'btn ' + (a.danger ? 'danger' : 'pri')} autoFocus onClick=${() => a.done(true)}>${a.ok || 'Đồng ý'}</button>`}><p style=${{ whiteSpace: 'pre-line' }}>${a.text}</p><//>`;
}
/* Trường nhập */
const fid = l => 'f-' + norm(l).replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
function F({ l, v, set, type = 'text', opts, err, full, area, id, ...p }) {
  const i = id || fid(l), on = e => set(e.target.value);
  return html`<label className=${'f' + (err ? ' bad' : '') + (full ? ' full' : '')} htmlFor=${i}><span>${l}</span>
    ${opts ? html`<select id=${i} value=${v ?? ''} onChange=${on} ...${p}>${opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return html`<option key=${a} value=${a}>${b}</option>`; })}</select>`
      : area ? html`<textarea id=${i} value=${v ?? ''} onChange=${on} ...${p}></textarea>` : html`<input id=${i} type=${type} value=${v ?? ''} onChange=${on} autoComplete="off" ...${p} />`}
    ${err && html`<em role="alert">${err}</em>`}</label>`;
}
function DateF({ l, v, set, err }) {
  const o = parseDate(v);
  return html`<div className=${'f' + (err ? ' bad' : '')}><span><label htmlFor=${fid(l)}>${l}</label></span><input id=${fid(l)} value=${v} placeholder="dd-mm-yyyy" inputMode="numeric" autoComplete="off" onChange=${e => set(e.target.value)} onBlur=${() => o && set(fmtDate(o))} />
    <div className="cal" title="Chọn lịch"><${Ic} n="cal" /><input type="date" id=${fid(l) + '-lich'} aria-label=${'Chọn lịch: ' + l} value=${o?.d ? `${String(o.y).padStart(4, '0')}-${pad(o.m)}-${pad(o.d)}` : ''} onChange=${e => e.target.value && set(e.target.value.split('-').reverse().join('-'))} /></div>${err && html`<em role="alert">${err}</em>`}</div>`;
}
const Tabs = ({ items, on, set }) => html`<div className="tabs" role="tablist">${items.map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${on === k} className=${on === k ? 'on' : ''} onClick=${() => set(k)}>${t}</button>`)}</div>`;
const Empty = ({ t, children }) => html`<div className="empty"><b>${t}</b>${children}</div>`;

/* Biểu tượng nét đơn */
const P = { x: 'M6 6l12 12M18 6L6 18', menu: 'M3 6h18M3 12h18M3 18h18', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', out: 'M12 15V3M8 7l4-4 4 4M5 13v7h14v-7', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', right: 'M5 12h14M13 6l6 6-6 6', left: 'M19 12H5M11 6l-6 6 6 6', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6', file: 'M6 3h8l4 4v14H6zM14 3v4h4' };
const Ic = ({ n }) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d=${P[n]} /></svg>`;
/* Biểu tượng màu của thanh bên (vẽ mới) */
const NI = {
  tree: html`<path d="M16 9v6M7 21v-4h18v4M16 15v6" stroke="#0f4068" strokeWidth="2" fill="none"/><circle cx="16" cy="6" r="4.5" fill="#d0021b"/><circle cx="7" cy="24" r="4.5" fill="#1b6fae"/><circle cx="16" cy="24" r="4.5" fill="#f2a33a"/><circle cx="25" cy="24" r="4.5" fill="#1b6fae"/>`,
  clan: html`<path d="M3 9c5-2 9-1 13 2 4-3 8-4 13-2v17c-5-2-9-1-13 2-4-3-8-4-13-2z" fill="#f7e2ae" stroke="#8a5a1c" strokeWidth="1.5"/><path d="M16 11v17" stroke="#8a5a1c" strokeWidth="1.5"/><path d="M16 9c-5 0-6-4-6-6 4 0 6 2 6 6zM16 9c5 0 6-4 6-6-4 0-6 2-6 6z" fill="#2e9e4f"/><path d="M7 15h5M7 19h5M20 15h5M20 19h5" stroke="#8a5a1c" strokeWidth="1.6"/>`,
  list: html`<circle cx="10" cy="9" r="5" fill="#f4c79a"/><path d="M5 9c0-7 10-7 10 0-3-3-7-3-10 0z" fill="#3b2413"/><path d="M2 28c0-15 16-15 16 0z" fill="#1b8fd0"/><circle cx="22" cy="10" r="5" fill="#f8d3ab"/><path d="M16 15c-1-13 13-13 12 0l-2 1c1-7-7-7-8 0z" fill="#8c3b1a"/><path d="M14 28c0-14 16-14 16 0z" fill="#d6293a"/>`,
  events: html`<rect x="3" y="5" width="26" height="24" rx="2" fill="#fff" stroke="#8a93a0"/><path d="M3 5h26v8H3z" fill="#d6293a"/><path d="M9 2v6M16 2v6M23 2v6" stroke="#5b2430" strokeWidth="2"/><circle cx="11" cy="21" r="4.5" fill="none" stroke="#d6293a" strokeWidth="2"/><path d="M11 18.500v3h2" stroke="#d6293a" fill="none" strokeWidth="1.500"/><path d="M19 17h2M23 17h2M19 21h2M23 21h2M19 25h2M23 25h2" stroke="#1b3f63" strokeWidth="2.400"/>`,
  system: html`<g fill="#d6402b"><circle cx="13" cy="19" r="7.500"/><path d="M11.500 8.500h3v21h-3zM2.500 17.500h21v3h-21z"/><path d="M4.500 12.600l2-2 15 15-2 2zM19.500 10.600l2 2-15 15-2-2z"/></g><circle cx="13" cy="19" r="3.300" fill="#f3f3f3"/><circle cx="25" cy="7" r="4.500" fill="#f2b632"/><circle cx="25" cy="7" r="1.800" fill="#f3f3f3"/>`,
  info: html`<circle cx="16" cy="11" r="6.500" fill="#f4c79a"/><path d="M9 11c-1-11 15-11 14 0-3-4-10-4-14 0z" fill="#1d1d24"/><path d="M5 30c0-15 22-15 22 0z" fill="#f2b632"/><path d="M16 19l-3 3 3 8 3-8z" fill="#1d1d24"/><path d="M23 11v3c0 2-2 3-4 3" stroke="#333" strokeWidth="1.600" fill="none"/>`,
  update: html`<rect x="2" y="5" width="24" height="18" rx="2" fill="#bfe3f7"/><path d="M2 5h24v6H2z" fill="#2456c4"/><path d="M6 15h8M6 19h5" stroke="#2456c4" strokeWidth="2"/><circle cx="23" cy="22" r="8" fill="#f3f3f3"/><path d="M18 22a5 5 0 019-3M28 22a5 5 0 01-9 3" stroke="#1d9a63" strokeWidth="2.600" fill="none"/><path d="M28 15v5h-5zM18 29v-5h5z" fill="#1d9a63"/>`,
  lock: html`<path d="M10 14V9a6 6 0 0112 0v5" stroke="#8a93a0" strokeWidth="3" fill="none"/><rect x="7" y="12" width="18" height="10" rx="2" fill="#f7c93e"/><circle cx="16" cy="17" r="2" fill="#4a3300"/><rect x="2" y="21" width="28" height="9" rx="2" fill="#e2702c"/><path d="M7 25.500h.1M13 25.500h.1M19 25.500h.1M25 25.500h.1" stroke="#fff" strokeWidth="3.500" strokeLinecap="round"/>`,
  key: html`<circle cx="10" cy="11" r="7" fill="#f2b632"/><circle cx="8.500" cy="9.500" r="2.300" fill="#f3f3f3"/><path d="M14 15l12 12M20 21l3-3M24 25l3-3" stroke="#c98a12" strokeWidth="3.400" strokeLinecap="round"/>`,
  help: html`<rect x="4" y="3" width="20" height="26" rx="2" fill="#a98467"/><path d="M8 9h12M8 14h12M8 19h7" stroke="#fff" strokeWidth="2"/><circle cx="23" cy="23" r="7.500" fill="#d6293a"/><path d="M20.800 21.500c0-3.400 4.700-3 4.300 0-.2 1.500-2.100 1.500-2.100 3M23 27h.1" stroke="#fff" strokeWidth="1.900" fill="none" strokeLinecap="round"/>`
};
const NavIcon = ({ n }) => html`<svg viewBox="0 0 32 32" aria-hidden="true">${NI[n]}</svg>`;
/* Hình minh họa: cây cổ thụ trên nền sen */
const Art = ({ cls }) => html`<svg className=${cls} viewBox="0 0 600 190" role="img" aria-label="Cây cổ thụ có rễ, biểu trưng cho cội nguồn">
  <rect width="600" height="190" fill="#f6e4c3"/><circle cx="300" cy="88" r="76" fill="#d6402b"/><path d="M0 160q150-34 300-12t300-6v48H0z" fill="#a9682c"/><path d="M0 172q160-20 320-6t280-6v30H0z" fill="#7c471b"/>
  <path d="M288 154c6-22 2-40-14-58l8-4c8 8 13 15 15 22 2-12 1-24-1-36h9c0 14 0 26 2 38 4-9 10-16 18-22l6 5c-16 16-20 32-13 55l22 12h-26l-12-6-14 7h-26z" fill="#5a2f12"/>
  ${[[300, 48, 34], [258, 66, 28], [342, 66, 28], [230, 92, 20], [370, 92, 20], [282, 82, 20], [320, 84, 18]].map(([x, y, r], i) => html`<g key=${i}><circle cx=${x} cy=${y} r=${r} fill="#1f7a45"/><circle cx=${x - r * .22} cy=${y - r * .25} r=${r * .66} fill="#3ba362"/></g>`)}
  ${[[300, 34], [262, 56], [340, 58], [232, 88], [368, 90]].map(([x, y], i) => html`<circle key=${i} cx=${x} cy=${y} r="6" fill="#ffd15c" stroke="#8a5a1c" strokeWidth="1.5"/>`)}
  ${[[86, 148, 1], [514, 146, -1]].map(([x, y, s], i) => html`<g key=${i} transform=${`translate(${x} ${y}) scale(${s} 1)`}><ellipse cx="34" cy="20" rx="46" ry="10" fill="#2f7d59"/><path d="M0 12C-46 4-44-26-34-34-18-28-6-14 0 12zM0 12c46-8 44-38 34-46C18-28 6-14 0 12z" fill="#e58aa0"/><path d="M0 12c-24-14-26-42-14-56C-2-34 2-14 0 12zM0 12c24-14 26-42 14-56C2-34-2-14 0 12z" fill="#f2adbd"/><path d="M0 12c-14-18-12-46 0-62 12 16 14 44 0 62z" fill="#fbd5de"/></g>`)}</svg>`;
/* Ảnh đại diện */
const avColors = g => g === 'Nam' ? ['#1b6fae', '#2b1a10'] : g === 'Nữ' ? ['#b83a5b', '#5a2a14'] : ['#7b8790', '#4d565d'];
const AvShape = ({ g }) => { const [c, h] = avColors(g); return html`<${React.Fragment}><rect width="48" height="56" fill="#e8eef2"/>${g === 'Nữ' && html`<path d="M11 38C8 6 40 6 37 38z" fill=${h}/>`}<path d="M4 56c0-20 40-20 40 0z" fill=${c}/><path d="M20 32h8v8l-4 4-4-4z" fill="#e3ad80"/><ellipse cx="24" cy="24" rx="9" ry="11" fill="#f4c79a"/><path d=${g === 'Nữ' ? 'M14 25C13 8 35 8 34 25c-3-6-8-8-12-9-2 4-5 7-8 9z' : 'M14 23C12 7 36 7 34 23c-3-7-14-8-20 0z'} fill=${h}/><//>`; };
const Av = ({ m, w = 40 }) => { const [bad, sb] = useState(''), src = imgSrc(m.photo); return m.photo && bad !== src ? html`<img className="av" src=${src} alt="" width=${w} height=${w * 7 / 6} onError=${() => sb(src)} />` : html`<svg className="av" viewBox="0 0 48 56" width=${w} height=${w * 7 / 6} aria-hidden="true"><${AvShape} g=${m.gender} /></svg>`; };
const life = m => [show(m.birth) || '?', m.status === 'Đã mất' ? show(m.death) || '?' : ''].filter(Boolean).join(' - ');
const safe = s => (norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gia-pha');
const nav = (page, arg = null) => window.__nav(page, arg), open = (t, p = {}) => window.__open(t, p);
