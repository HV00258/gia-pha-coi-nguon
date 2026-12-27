/* Tiện ích dùng chung: âm lịch, ngày tháng, đồ thị quan hệ, xuất tệp */
'use strict';
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/* ---------- Âm lịch Việt Nam (múi giờ 7, công thức thiên văn Meeus) ---------- */
const Lunar = (() => {
  const TZ = 7, F = Math.floor, PI = Math.PI, nm = new Map(), s2l = new Map();
  const jd = (d, m, y) => {
    const a = F((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    const g = d + F((153 * mm + 2) / 5) + 365 * yy + F(yy / 4) - F(yy / 100) + F(yy / 400) - 32045;
    return g < 2299161 ? d + F((153 * mm + 2) / 5) + 365 * yy + F(yy / 4) - 32083 : g;
  };
  const newMoon = k => {
    if (nm.has(k)) return nm.get(k);
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180, s = Math.sin;
    let J = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * s((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = (359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3) * dr;
    const P = (306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3) * dr;
    const A = (21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3) * dr;
    J += (0.1734 - 0.000393 * T) * s(M) + 0.0021 * s(2 * M) - 0.4068 * s(P) + 0.0161 * s(2 * P) - 0.0004 * s(3 * P)
      + 0.0104 * s(2 * A) - 0.0051 * s(M + P) - 0.0074 * s(M - P) + 0.0004 * s(2 * A + M) - 0.0004 * s(2 * A - M)
      - 0.0006 * s(2 * A + P) + 0.0010 * s(2 * A - P) + 0.0005 * s(2 * P + M);
    const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
    const r = F(J - dt + 0.5 + TZ / 24); nm.set(k, r); return r;
  };
  const sun = j => {
    const T = (j - 2451545) / 36525, T2 = T * T, dr = PI / 180, s = Math.sin;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    const D = (1.9146 - 0.004817 * T - 0.000014 * T2) * s(dr * M) + (0.019993 - 0.000101 * T) * s(2 * dr * M) + 0.00029 * s(3 * dr * M);
    const L = (L0 + D) * dr; return L - 2 * PI * F(L / (2 * PI));
  };
  const seg = d => F(sun(d - 0.5 - TZ / 24) / PI * 6);
  const m11 = y => { const k = F((jd(31, 12, y) - 2415021) / 29.530588853), n = newMoon(k); return seg(n) >= 9 ? newMoon(k - 1) : n; };
  const leapOff = a => { const k = F((a - 2415021.076998695) / 29.530588853 + 0.5); let i = 1, arc = seg(newMoon(k + i)), last; do { last = arc; i++; arc = seg(newMoon(k + i)); } while (arc !== last && i < 14); return i - 1; };
  const solar2lunar = (d, m, y) => {
    const n = jd(d, m, y); if (s2l.has(n)) return s2l.get(n);
    const k = F((n - 2415021.076998695) / 29.530588853);
    let st = newMoon(k + 1), nx = newMoon(k + 2); if (st > n) { nx = st; st = newMoon(k); }
    let a = m11(y), b = a, ly; if (a >= st) { ly = y; a = m11(y - 1); } else { ly = y + 1; b = m11(y + 1); }
    const diff = F((st - a) / 29); let lm = diff + 11, leap = false;
    if (b - a > 365) { const lo = leapOff(a); if (diff >= lo) { lm = diff + 10; if (diff === lo) leap = true; } }
    if (lm > 12) lm -= 12; if (lm >= 11 && diff < 4) ly--;
    const r = { d: n - st + 1, m: lm, y: ly, leap, len: nx - st, jd: n }; s2l.set(n, r); return r;
  };
  const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  const TIET = ['Xuân phân', 'Thanh minh', 'Cốc vũ', 'Lập hạ', 'Tiểu mãn', 'Mang chủng', 'Hạ chí', 'Tiểu thử', 'Đại thử', 'Lập thu', 'Xử thử', 'Bạch lộ', 'Thu phân', 'Hàn lộ', 'Sương giáng', 'Lập đông', 'Tiểu tuyết', 'Đại tuyết', 'Đông chí', 'Tiểu hàn', 'Đại hàn', 'Lập xuân', 'Vũ thủy', 'Kinh trập'];
  const HD = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011'];
  const yearName = y => CAN[(y + 6) % 10] + ' ' + CHI[(y + 8) % 12];
  const info = (d, m, y) => {
    const l = solar2lunar(d, m, y), j = l.jd, h = HD[((j + 1) % 12) % 6];
    return { ...l, year: yearName(l.y), day: CAN[(j + 9) % 10] + ' ' + CHI[(j + 1) % 12], term: TIET[F(sun(j + 0.5 - TZ / 24) / PI * 12)],
      hours: CHI.map((c, i) => h[i] === '1' ? `${c} (${(i * 2 + 23) % 24}-${i * 2 + 1})` : '').filter(Boolean).join(', ') };
  };
  return { jd, solar2lunar, info, yearName };
})();

/* ---------- Ngày tháng: chuỗi "yyyy", "mm-yyyy" hoặc "dd-mm-yyyy" ---------- */
const dim = (m, y) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function parseDate(s) {
  s = String(s || '').trim(); if (!s) return null;
  const p = s.split(/[-/.\s]+/).map(Number); if (p.some(n => !Number.isInteger(n)) || p.length > 3) return undefined;
  const [y, m, d] = p.reverse(); if (y < 1000 || y > 2200) return undefined;
  if (m !== undefined && (m < 1 || m > 12)) return undefined; if (d !== undefined && (d < 1 || d > dim(m, y))) return undefined;
  return { y, m, d };
}
const fmtDate = o => !o ? '' : [o.d && pad(o.d), o.m && pad(o.m), o.y].filter(Boolean).join('-');
const show = s => { const o = parseDate(s); return o ? fmtDate(o).replace(/-/g, '/') : ''; };
const dkey = s => { const o = parseDate(s); return o ? o.y * 10000 + (o.m || 0) * 100 + (o.d || 0) : null; };
const today = () => { const n = new Date(); return { d: n.getDate(), m: n.getMonth() + 1, y: n.getFullYear() }; };
const tkey = o => o.y * 10000 + o.m * 100 + o.d;
const addDays = (o, n) => { const t = new Date(Date.UTC(o.y, o.m - 1, o.d + n)); return { d: t.getUTCDate(), m: t.getUTCMonth() + 1, y: t.getUTCFullYear() }; };
const dow = o => new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay();
const DOW = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
function ageOf(m, at = today()) {
  const b = parseDate(m.birth); if (!b) return null;
  let e = at; if (m.status === 'Đã mất') { e = parseDate(m.death); if (!e) return null; }
  let a = e.y - b.y; if (b.m && e.m && (e.m < b.m || (e.m === b.m && (e.d || 31) < (b.d || 1)))) a--; return Math.max(0, a);
}
/* Ngày giỗ âm lịch {d,m}: nhập tay, hoặc tự đổi từ ngày mất dương lịch đầy đủ */
function gioOf(m) {
  if (m.status !== 'Đã mất') return null;
  const t = parseDM(m.gio); if (t) return t;
  const o = parseDate(m.death); if (o && o.d) { const l = Lunar.solar2lunar(o.d, o.m, o.y); return { d: l.d, m: l.m }; } return null;
}
function parseDM(s) { const p = String(s || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})$/); return p && +p[1] >= 1 && +p[1] <= 31 && +p[2] >= 1 && +p[2] <= 12 ? { d: +p[1], m: +p[2] } : null; }

/* ---------- Đồ thị quan hệ ---------- */
function buildGraph(M) {
  const kids = {}, sp = {}, gen = {}, all = Object.values(M);
  const link = (a, b) => { if (a !== b && M[a] && M[b]) { (sp[a] ||= new Set()).add(b); (sp[b] ||= new Set()).add(a); } };
  for (const m of all) { for (const s of m.spouses || []) link(m.id, s); }
  for (const m of all) {
    for (const p of new Set([m.father, m.mother])) if (M[p] && p !== m.id) (kids[p] ||= []).push(m);
    if (m.father && m.mother) link(m.father, m.mother);
  }
  for (const k in kids) kids[k].sort((a, b) => (a.order || 99) - (b.order || 99) || (dkey(a.birth) || 9e9) - (dkey(b.birth) || 9e9));
  const g = (id, seen) => {
    if (id in gen) return gen[id]; if (seen.has(id)) return null; seen.add(id);
    const m = M[id]; let r = null;
    if (m.inClan) { const p = [m.father, m.mother].find(x => M[x]?.inClan); const pg = p && g(p, seen); r = pg ? pg + 1 : (+m.gen || 1); }
    else {
      const s = [...(sp[id] || [])].find(x => M[x].inClan); if (s) r = g(s, seen);
      if (!r) for (const c of kids[id] || []) { const cg = g(c.id, seen); if (cg) { r = Math.max(0, cg - 1); break; } }
    }
    return gen[id] = r;
  };
  for (const m of all) g(m.id, new Set());
  const G = { M, all, gen, kids: id => kids[id] || [], spouses: id => [...(sp[id] || [])].map(x => M[x]) };
  G.maxGen = Math.max(0, ...all.filter(m => m.inClan).map(m => gen[m.id] || 0));
  G.descend = id => { const s = new Set([id]), q = [id]; while (q.length) for (const c of G.kids(q.pop())) if (!s.has(c.id)) { s.add(c.id); q.push(c.id); } return s; };
  G.roots = all.filter(m => m.inClan && !M[m.father]?.inClan && !M[m.mother]?.inClan).sort((a, b) => G.descend(b.id).size - G.descend(a.id).size);
  return G;
}
const inlawLabel = m => m.inClan ? 'Trong họ' : m.gender === 'Nữ' ? 'Con dâu' : m.gender === 'Nam' ? 'Con rể' : 'Dâu/rể';

/* ---------- Bố cục phả đồ ---------- */
function layoutTree(G, root, o) {
  const W = o.photo ? 176 : 138, H = o.photo ? 66 : 48, CG = 18, SG = 26, LG = 64, lr = o.dir === 'LR';
  const seen = new Set(), nodes = [], links = [];
  const make = (m, d) => {
    seen.add(m.id);
    const sps = o.inlaw ? G.spouses(m.id).filter(s => !seen.has(s.id) && !s.inClan) : []; sps.forEach(s => seen.add(s.id));
    const cards = [m, ...sps], all = G.kids(m.id).filter(k => !seen.has(k.id) && (o.maternal || m.gender !== 'Nữ'));
    const open = d < o.depth && !o.closed.has(m.id), ks = open ? all.map(k => seen.has(k.id) ? null : make(k, d + 1)).filter(Boolean) : [];
    const own = lr ? cards.length * (H + 10) - 10 : cards.length * (W + CG) - CG;
    const sum = ks.reduce((a, k) => a + k.w, 0) + Math.max(0, ks.length - 1) * SG;
    return { m, d, cards, ks, own, sum, w: Math.max(own, sum), hidden: open ? 0 : all.length, can: all.length > 0 };
  };
  const place = (n, at) => {
    const step = lr ? H + 10 : W + CG, main = n.d * ((lr ? W : H) + LG); let c = at + (n.w - n.own) / 2;
    n.pos = n.cards.map((m, i) => { const b = c + i * step, r = lr ? { x: main, y: b } : { x: b, y: main }; nodes.push({ ...r, m, first: i === 0, can: i === 0 && n.can, hidden: i === 0 ? n.hidden : 0 }); return r; });
    for (let i = 1; i < n.pos.length; i++) { const p = n.pos[0], q = n.pos[i]; links.push({ t: 's', d: lr ? `M${p.x + W / 2 - (i - 1) * 9} ${p.y + H}V${q.y}` : `M${q.x - CG} ${q.y + H / 2}H${q.x}` }); }
    let k = at + (n.w - n.sum) / 2;
    for (const ch of n.ks) {
      place(ch, k); k += ch.w + SG;
      const other = ch.m.father === n.m.id ? ch.m.mother : ch.m.father, i = n.cards.findIndex(x => x.id === other), q = ch.pos[0];
      if (lr) { const y0 = i > 0 ? n.pos[i].y - 5 : n.pos[0].y + H / 2, x0 = i > 0 ? main + W / 2 - (i - 1) * 9 : main + W, bx = main + W + LG / 2 + Math.max(0, i - 1) * 8; links.push({ t: 'c', d: `M${x0} ${y0}H${bx}V${q.y + H / 2}H${q.x}` }); }
      else { const x0 = i > 0 ? n.pos[i].x - CG / 2 : n.pos[0].x + W / 2, y0 = i > 0 ? main + H / 2 : main + H, by = main + H + LG / 2 + Math.max(0, i - 1) * 8; links.push({ t: 'c', d: `M${x0} ${y0}V${by}H${q.x + W / 2}V${q.y}` }); }
    }
  };
  const t = make(root, 0); place(t, 0);
  const depth = Math.max(...nodes.map(n => lr ? n.x / (W + LG) : n.y / (H + LG))) + 1;
  return { nodes, links, W, H, LG, lr, rows: Math.round(depth), gen: G.gen[root.id] || 1, w: Math.max(...nodes.map(n => n.x)) + W, h: Math.max(...nodes.map(n => n.y)) + H };
}

/* ---------- Tạo tệp: ZIP, DOCX, PDF ---------- */
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) {
  const E = new TextEncoder(), out = [], cen = []; let off = 0;
  const hd = (...a) => { const b = new DataView(new ArrayBuffer(a.reduce((s, x) => s + x[0], 0))); let p = 0; for (const [n, v] of a) { n === 2 ? b.setUint16(p, v, true) : b.setUint32(p, v, true); p += n; } return new Uint8Array(b.buffer); };
  for (const [name, txt] of files) {
    const n = E.encode(name), d = E.encode(txt); let c = 0xFFFFFFFF; for (const b of d) c = crcT[(c ^ b) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0;
    const core = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
    out.push(hd([4, 0x04034b50], ...core), n, d);
    cen.push(hd([4, 0x02014b50], [2, 20], ...core, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]), n); off += 30 + n.length + d.length;
  }
  const cs = cen.reduce((s, x) => s + x.length, 0);
  return new Blob([...out, ...cen, hd([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, cs], [4, off], [2, 0])]);
}
function makeDocx(blocks) {
  const run = (t, o = {}) => `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.sz || 24}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
  const body = blocks.map(b => b.br ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' :
    `<w:p><w:pPr>${b.h ? `<w:pStyle w:val="Heading${b.h}"/><w:keepNext/>` : ''}<w:spacing w:before="${b.h ? 240 : 0}" w:after="${b.after ?? 100}"/>${b.ind ? `<w:ind w:left="${b.ind}"/>` : ''}${b.c ? '<w:jc w:val="center"/>' : ''}</w:pPr>${(b.runs || [[b.t, b]]).map(([t, o]) => run(t, o)).join('')}</w:p>`).join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', st = n => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:outlineLvl w:val="${n - 1}"/></w:pPr></w:style>`;
  return zip([
    ['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ['_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/styles.xml', X + `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${st(1)}${st(2)}</w:styles>`],
    ['word/document.xml', X + `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`]]);
}
/* pages: [{canvas, w, h}] theo điểm PDF; ảnh được đặt vừa trang */
async function makePdf(pages) {
  const E = new TextEncoder(), parts = [], pos = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? E.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, s) => { pos[n] = len; put(`${n} 0 obj\n${s}\nendobj\n`); };
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
  for (let i = 0; i < pages.length; i++) {
    const { canvas: c, w, h } = pages[i], n = 3 + i * 3, k = Math.min(w / c.width, h / c.height), iw = c.width * k, ih = c.height * k;
    const j = new Uint8Array(await (await new Promise((r, f) => c.toBlob(b => b ? r(b) : f(new Error('Ảnh quá lớn')), 'image/jpeg', .92))).arrayBuffer());
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    const s = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${((w - iw) / 2).toFixed(2)} ${((h - ih) / 2).toFixed(2)} cm /I Do Q`; obj(n + 1, `<</Length ${s.length}>>stream\n${s}\nendstream`);
    pos[n + 2] = len; put(`${n + 2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`); put(j); put('\nendstream\nendobj\n');
  }
  const x = len, N = 3 + pages.length * 3;
  put(`xref\n0 ${N}\n0000000000 65535 f \n${pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts);
}
/* Bảng → các trang A4 ngang */
function tablePages(title, sub, cols, rows) {
  const W = 1754, H = 1240, mg = 60, tw = cols.reduce((a, c) => a + c[1], 0), pages = []; let c, g, y;
  const F = 'Roboto, Arial, sans-serif';
  const wrap = (t, w) => { const L = []; let l = ''; for (const s of String(t ?? '').split(' ')) { if (l && g.measureText(l + ' ' + s).width > w) { L.push(l); l = s; } else l = l ? l + ' ' + s : s; } L.push(l); return L.slice(0, 3); };
  const head = () => {
    c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); y = mg;
    if (!pages.length) { g.fillStyle = '#0f4068'; g.font = `700 34px ${F}`; g.fillText(title, mg, y + 30); g.font = `20px ${F}`; g.fillStyle = '#444'; g.fillText(sub, mg, y + 64); y += 90; }
    g.fillStyle = '#4f6e87'; g.fillRect(mg, y, W - 2 * mg, 40); g.fillStyle = '#fff'; g.font = `700 18px ${F}`; let x = mg; for (const [n, w] of cols) { g.fillText(n, x + 8, y + 26); x += w / tw * (W - 2 * mg); } y += 40;
    pages.push({ canvas: c, w: 842, h: 595 }); g.font = `18px ${F}`; g.fillStyle = '#555'; g.fillText('Trang ' + pages.length, W - mg - 80, H - 28);
  };
  head();
  for (const r of rows) {
    g.font = `18px ${F}`; const cw = cols.map(k => k[1] / tw * (W - 2 * mg)), t = r.map((v, i) => wrap(v, cw[i] - 16)), h = Math.max(...t.map(a => a.length)) * 24 + 12;
    if (y + h > H - 60) { head(); g.font = `18px ${F}`; }
    let x = mg; g.fillStyle = '#111'; t.forEach((a, i) => { a.forEach((l, j) => g.fillText(l, x + 8, y + 24 + j * 24)); x += cw[i]; });
    y += h; g.fillStyle = '#ccd3d9'; g.fillRect(mg, y, W - 2 * mg, 1);
  }
  return pages;
}
const loadScript = src => new Promise((r, f) => { const s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = () => { s.remove(); f(new Error('Không tải được thư viện Excel. Hãy kiểm tra mạng rồi thử lại.')); }; document.head.append(s); });
async function getXLSX() { if (!window.XLSX) await loadScript(window.DESKTOP ? 'xlsx.full.min.js' : 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); return window.XLSX; }
async function makeXlsx(name, head, rows) {
  const X = await getXLSX(), ws = X.utils.aoa_to_sheet([head, ...rows]); ws['!cols'] = head.map((h, i) => ({ wch: Math.min(40, Math.max(h.length, ...rows.map(r => String(r[i] ?? '').length)) + 2) })); ws['!autofilter'] = { ref: ws['!ref'] };
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, name); return X.write(wb, { type: 'array', bookType: 'xlsx' });
}
