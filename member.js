/* Thành viên: biểu mẫu, hồ sơ, danh sách, nhập/xuất */
'use strict';
const opt = (a, first) => [['', first], ...a.map(x => [x, x])];
const mLabel = (G, m) => `${m.name}${m.birth ? ' (' + parseDate(m.birth).y + ')' : ''}${G.gen[m.id] ? ' · đời ' + G.gen[m.id] : ''}`;
const byGen = G => (a, b) => (G.gen[a.id] ?? 999) - (G.gen[b.id] ?? 999) || a.name.localeCompare(b.name, 'vi');

/* Tạo sẵn dữ liệu theo quan hệ: con, vợ/chồng, cha, mẹ, anh chị em */
function presetMember(G, rel, of) {
  const b = normMember({ id: uid('m'), name: '', status: 'Còn sống', country: 'Việt Nam', gender: 'Nam' }), p = G.M[of]; b.gen = 1; if (!p) return b;
  const sp = G.spouses(of);
  if (rel === 'child') { const s = sp.length === 1 ? sp[0] : null, dad = p.gender === 'Nữ' ? s : p, mom = p.gender === 'Nữ' ? p : s; Object.assign(b, { father: dad?.id || '', mother: mom?.id || '', inClan: p.inClan || !!s?.inClan, order: G.kids(of).length + 1, hometown: (dad || p).hometown }); }
  if (rel === 'spouse') Object.assign(b, { gender: p.gender === 'Nữ' ? 'Nam' : 'Nữ', spouses: [of], inClan: !p.inClan });
  if (rel === 'sibling') Object.assign(b, { father: p.father, mother: p.mother, inClan: p.inClan, hometown: p.hometown });
  if (rel === 'father' || rel === 'mother') { const o = G.M[rel === 'father' ? p.mother : p.father]; Object.assign(b, { gender: rel === 'father' ? 'Nam' : 'Nữ', inClan: rel === 'father' ? p.inClan && !o?.inClan : false, spouses: o ? [o.id] : [], status: 'Không rõ' }); if (b.inClan) b.gen = Math.max(1, (G.gen[p.id] || 1) - 1); }
  return b;
}
function checkMember(m, M, G) {
  const e = {}, b = parseDate(m.birth), d = parseDate(m.death), by = b?.y;
  if (!m.name.trim()) e.name = 'Hãy nhập họ tên';
  if (m.birth.trim() && !b) e.birth = 'Ngày chưa đúng. Ví dụ: 1950, 03-1950 hoặc 15-03-1950';
  if (m.status === 'Đã mất' && m.death.trim() && !d) e.death = 'Ngày chưa đúng. Ví dụ: 1995 hoặc 20-11-1995';
  if (m.status === 'Đã mất' && m.gio.trim() && !parseDM(m.gio)) e.gio = 'Nhập ngày/tháng âm lịch, ví dụ 21/12';
  const cmp = (x, y) => x && y && (x.y - y.y || (x.m && y.m ? x.m - y.m || (x.d && y.d ? x.d - y.d : 0) : 0)), t = today();
  if (b && cmp(b, t) > 0) e.birth = 'Ngày sinh đang ở tương lai'; if (!e.death && m.status === 'Đã mất' && d) { if (cmp(d, t) > 0) e.death = 'Ngày mất đang ở tương lai'; else if (b && cmp(d, b) < 0) e.death = 'Ngày mất đang trước ngày sinh'; }
  for (const k of ['father', 'mother']) { const p = parseDate(M[m[k]]?.birth); if (p && by && p.y >= by) e[k] = `Sinh năm ${p.y}, không thể là cha/mẹ của người sinh năm ${by}`; }
  if (m.father && m.father === m.mother) e.mother = 'Cha và mẹ đang là cùng một người';
  if (by) for (const c of G.kids(m.id)) { const cb = parseDate(c.birth); if (cb && cb.y <= by) e.birth = `Con là ${c.name} sinh năm ${cb.y}, hãy kiểm tra lại năm sinh`; }
  if (m.email && !/^\S+@\S+\.\S+$/.test(m.email)) e.email = 'Email chưa đúng dạng';
  if (m.phone && !/^[\d\s+().-]{6,}$/.test(m.phone)) e.phone = 'Số điện thoại chưa đúng';
  return e;
}
/* Các thao tác ghi khi lưu một thành viên (đồng bộ hai chiều vợ/chồng, nối con khi thêm cha/mẹ) */
function memberOps(m, M, linkChild) {
  m = normMember(m); if (m.status !== 'Đã mất') { m.death = ''; m.gio = ''; m.grave = ''; }
  const ops = [], old = M[m.id];
  for (const o of Object.values(M)) if (o.id !== m.id) {
    const has = o.spouses.includes(m.id), want = m.spouses.includes(o.id), n = { ...o }; let ch = false;
    if (has && !want && old) { n.spouses = o.spouses.filter(x => x !== m.id); ch = true; } if (!has && want) { n.spouses = [...o.spouses, m.id]; ch = true; }
    if (linkChild?.id === o.id) { n[linkChild.k] = m.id; ch = true; }
    if (ch) ops.push({ c: 'members', id: o.id, data: n });
  }
  return [{ c: 'members', id: m.id, data: m }, ...ops];
}
async function deleteMember(m, G) {
  const k = G.kids(m.id).length;
  if (!await ask({ title: 'Xóa thành viên', danger: 1, ok: 'Xóa', text: `Xóa "${m.name}" khỏi gia phả?${k ? `\n${k} người con vẫn được giữ lại nhưng sẽ mất liên kết tới người này.` : ''}\nBạn có thể hoàn tác ngay sau khi xóa.` })) return false;
  const ops = [{ c: 'members', id: m.id, data: null }];
  for (const o of G.all) if (o.id !== m.id && (o.father === m.id || o.mother === m.id || o.spouses.includes(m.id))) ops.push({ c: 'members', id: o.id, data: { ...o, father: o.father === m.id ? '' : o.father, mother: o.mother === m.id ? '' : o.mother, spouses: o.spouses.filter(x => x !== m.id), gen: G.gen[o.id] || o.gen } });
  return store.commit(ops, 'Đã xóa ' + m.name);
}

function MemberForm({ id, rel, of, close }) {
  const { members: M } = useStore(), G = useMemo(() => buildGraph(M), [M]), L = store.lists();
  const [m, sm] = useDraft('member', () => id && M[id] ? { ...M[id] } : presetMember(G, rel, of)), [e, se] = useState({}), [busy, sb] = useState(false), first = useRef(JSON.stringify(m));
  const set = k => v => { sm(x => ({ ...x, [k]: v })); se(x => ({ ...x, [k]: '' })); };
  const bad = useMemo(() => G.descend(m.id), [G]), L2 = G.all.filter(x => !bad.has(x.id)).sort(byGen(G)), o2 = a => [['', '— Chưa rõ —'], ...a.map(x => [x.id, mLabel(G, x)])];
  const done = async () => { if (JSON.stringify(m) === first.current || await ask({ title: 'Bỏ thay đổi?', text: 'Thông tin vừa nhập chưa được lưu.', ok: 'Bỏ thay đổi', danger: 1 })) close(); };
  const save = async () => {
    const er = checkMember(m, M, G); se(er); const k = Object.keys(er).find(x => er[x]);
    if (k) { toast('Hãy sửa các ô được đánh dấu đỏ.', 'err'); setTimeout(() => document.querySelector('dialog .bad input, dialog .bad select')?.focus()); return; }
    sb(true); const now = id && store.st.members[id], old = JSON.parse(first.current), out = now ? { ...now, ...Object.fromEntries(Object.entries(m).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(old[k]))) } : m; // chỉ ghi ô vừa sửa, giữ thay đổi vừa đồng bộ về
    const ok = await store.commit(memberOps(out, store.st.members, (rel === 'father' || rel === 'mother') && !id ? { id: of, k: rel } : null), id ? 'Đã cập nhật ' + m.name.trim() : 'Đã thêm ' + m.name.trim()); sb(false);
    if (ok) { if (!id) HOT.focus = rel === 'child' || rel === 'spouse' ? of : m.id; close(); store.emit(); }
  };
  const photo = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; sb(true); try { set('photo')(await putImage(f, 420)); } catch (x) { toast(x.message || 'Chưa tải được ảnh.', 'err'); } sb(false); };
  const dead = m.status === 'Đã mất', d = parseDate(m.death), autoGio = dead && !m.gio && d?.d ? gioOf(m) : null, title = id ? 'Sửa thành viên' : { child: 'Thêm con', spouse: 'Thêm vợ / chồng', father: 'Thêm cha', mother: 'Thêm mẹ', sibling: 'Thêm anh chị em' }[rel] || 'Thêm thành viên';
  return html`<${Dialog} title=${title + (of && M[of] ? ' của ' + M[of].name : '')} w=${860} onClose=${done} foot=${html`<button className="btn" onClick=${done}>Quay lại</button><button className="btn pri" disabled=${busy} onClick=${save}>${busy ? 'Đang lưu…' : 'Lưu thành viên'}</button>`}>
    <fieldset><legend>Thông tin chung</legend><div className="form">
      <div className="full row"><${Av} m=${m} w=${60} /><label className="btn">Chọn ảnh<input id="f-anh" type="file" accept="image/*" hidden onChange=${photo} /></label>${m.photo && html`<button className="btn" onClick=${() => set('photo')('')}>Bỏ ảnh</button>`}</div>
      <${F} l="Họ tên *" v=${m.name} set=${set('name')} err=${e.name} /><${F} l="Giới tính" v=${m.gender} set=${set('gender')} opts=${['Nam', 'Nữ', 'Không rõ']} />
      <${F} l="Kiểu tên khác" v=${m.nameType} set=${set('nameType')} opts=${opt(L.nameTypes, '— Không có —')} /><${F} l="Tên khác" v=${m.alias} set=${set('alias')} />
      <${DateF} l="Ngày sinh" v=${m.birth} set=${set('birth')} err=${e.birth} /><${F} l="Quê quán" v=${m.hometown} set=${set('hometown')} />
      <${F} l="Quốc gia" v=${m.country} set=${set('country')} opts=${opt(L.countries, '— Chưa rõ —')} /><${F} l="Tôn giáo" v=${m.religion} set=${set('religion')} opts=${opt(L.religions, '— Chưa ghi —')} />
      <${F} l="Trạng thái" v=${m.status} set=${set('status')} opts=${['Còn sống', 'Đã mất', 'Không rõ']} /></div></fieldset>
    ${dead && html`<fieldset><legend>Ngày mất và phần mộ</legend><div className="form"><${DateF} l="Ngày mất (dương lịch)" v=${m.death} set=${set('death')} err=${e.death} /><${F} l="Ngày giỗ (âm lịch)" v=${m.gio} set=${set('gio')} err=${e.gio} placeholder=${autoGio ? `Tự tính: ${autoGio.d}/${autoGio.m}` : 'ngày/tháng'} /><${F} l="Nơi an táng" v=${m.grave} set=${set('grave')} /></div></fieldset>`}
    <fieldset><legend>Quan hệ trong gia phả</legend><div className="form">
      <${F} l="Thuộc" v=${m.inClan ? '1' : ''} set=${v => set('inClan')(!!v)} opts=${[['1', 'Trong dòng họ'], ['', 'Dâu / rể']]} /><${F} l="Thứ tự con" type="number" min="0" v=${m.order || ''} set=${v => set('order')(+v)} />
      <${F} l="Cha" v=${m.father} set=${set('father')} err=${e.father} opts=${o2(L2.filter(x => x.gender !== 'Nữ' || x.id === m.father))} /><${F} l="Mẹ" v=${m.mother} set=${set('mother')} err=${e.mother} opts=${o2(L2.filter(x => x.gender !== 'Nam' || x.id === m.mother))} />
      <${F} l="Quan hệ với cha mẹ" v=${m.relation} set=${set('relation')} opts=${opt(L.relations, '— Chưa ghi —')} />
      ${m.inClan && !M[m.father]?.inClan && !M[m.mother]?.inClan && html`<${F} l="Đời thứ (khi chưa có cha mẹ)" type="number" min="1" v=${m.gen || 1} set=${v => set('gen')(+v)} />`}
      <div className="full"><${F} l="Thêm vợ / chồng" v="" set=${v => v && set('spouses')([...m.spouses, v])} opts=${[['', '— Chọn người —'], ...G.all.filter(x => x.id !== m.id && !m.spouses.includes(x.id) && x.id !== m.father && x.id !== m.mother && (x.gender !== m.gender || x.gender === 'Không rõ')).sort(byGen(G)).map(x => [x.id, mLabel(G, x)])]} />
        <div className="row" style=${{ marginTop: 6 }}>${m.spouses.filter(x => M[x]).map(x => html`<span key=${x} className="tag" style=${{ display: 'inline-flex', alignItems: 'center' }}>${M[x].name}<button className="ib" aria-label=${'Bỏ liên kết với ' + M[x].name} onClick=${() => set('spouses')(m.spouses.filter(y => y !== x))}><${Ic} n="x" /></button></span>`)}</div></div></div></fieldset>
    <fieldset><legend>Liên hệ và tiểu sử</legend><div className="form"><${F} l="Nghề nghiệp" v=${m.job} set=${set('job')} /><${F} l="Học vấn" v=${m.education} set=${set('education')} /><${F} l="Điện thoại" type="tel" v=${m.phone} set=${set('phone')} err=${e.phone} /><${F} l="Email" type="email" v=${m.email} set=${set('email')} err=${e.email} /><${F} full l="Địa chỉ" v=${m.address} set=${set('address')} /><${F} full area l="Tiểu sử" v=${m.bio} set=${set('bio')} /></div></fieldset><//>`;
}

function MemberView({ id, close }) {
  const { members: M } = useStore(), G = useMemo(() => buildGraph(M), [M]), m = M[id];
  useEffect(() => { if (!m) close(); }, [m]); if (!m) return null;
  const go = x => html`<button key=${x.id} className="link tap" onClick=${() => { close(); open('view', { id: x.id }); }}>${x.name}</button>`, list = a => a.length ? html`<span className="row">${a.map(go)}</span>` : '';
  const g = gioOf(m), a = ageOf(m), par = [M[m.father], M[m.mother]].filter(Boolean), sib = [...new Map(par.flatMap(p => G.kids(p.id)).filter(x => x.id !== id).map(x => [x.id, x])).values()];
  const R = [['Tên khác', [m.nameType, m.alias].filter(Boolean).join(': ')], ['Giới tính', m.gender], ['Ngày sinh', show(m.birth)], [m.status === 'Đã mất' ? 'Hưởng thọ' : 'Tuổi', a != null ? a + ' tuổi' : ''], ['Ngày mất', show(m.death)], ['Ngày giỗ', g && `${g.d}/${g.m} âm lịch`], ['Nơi an táng', m.grave], ['Cha', M[m.father] && go(M[m.father])], ['Mẹ', M[m.mother] && go(M[m.mother])], ['Quan hệ', m.relation], ['Vợ / chồng', list(G.spouses(id))], ['Con', list(G.kids(id))], ['Anh chị em', list(sib)], ['Quê quán', m.hometown], ['Địa chỉ', m.address], ['Điện thoại', m.phone], ['Email', m.email], ['Nghề nghiệp', m.job], ['Học vấn', m.education], ['Quốc gia', m.country], ['Tôn giáo', m.religion]].filter(r => r[1]);
  return html`<${Dialog} title="Hồ sơ thành viên" w=${640} onClose=${close} foot=${html`<button className="btn danger" onClick=${async () => await deleteMember(m, G) && close()}>Xóa</button><span className="grow"></span><button className="btn" onClick=${() => { HOT.focus = id; HOT.tab = 'build'; close(); nav('tree'); }}>Xem trong phả hệ</button><button className="btn pri" onClick=${() => { close(); open('member', { id }); }}>Sửa</button>`}>
    <div className=${'row ' + (m.status === 'Đã mất' ? 'dead' : '')} style=${{ flexWrap: 'nowrap', marginBottom: 14 }}><${Av} m=${m} w=${76} /><div><h3 style=${{ fontSize: 24 }}>${m.name}</h3><p className="row" style=${{ marginTop: 6 }}><span className="tag">Đời ${G.gen[id] ?? '?'}</span><span className="tag">${inlawLabel(m)}</span><span className=${'tag ' + (m.status === 'Đã mất' ? 'r' : 'g')}>${m.status}</span></p></div></div>
    <table><tbody>${R.map(([k, v]) => html`<tr key=${k}><td className="muted" style=${{ width: 120 }}>${k}</td><td>${v}</td></tr>`)}</tbody></table>${m.bio && html`<h3 style=${{ margin: '14px 0 4px' }}>Tiểu sử</h3><p className="prose">${m.bio}</p>`}<//>`;
}

/* ---------- Danh sách thành viên ---------- */
const AGES = [['', 'Tất cả'], ['0-5', '0 - 5'], ['6-17', '6 - 17'], ['18-40', '18 - 40'], ['41-59', '41 - 59'], ['60-69', '60 - 69'], ['70-79', '70 - 79'], ['80-999', 'Từ 80'], ['?', 'Không rõ']];
const inAge = (m, r) => { if (!r) return true; if (m.status !== 'Còn sống') return false; const a = ageOf(m); if (r === '?') return a == null; const [x, y] = r.split('-'); return a != null && a >= x && a <= y; };
const COLX = ['Mã', 'Họ tên', 'Kiểu tên khác', 'Tên khác', 'Giới tính', 'Ngày sinh', 'Trạng thái', 'Ngày mất', 'Ngày giỗ (âm lịch)', 'Nơi an táng', 'Mã cha', 'Mã mẹ', 'Mã vợ/chồng', 'Quan hệ', 'Thứ tự con', 'Trong dòng họ', 'Đời', 'Quê quán', 'Địa chỉ', 'Điện thoại', 'Email', 'Nghề nghiệp', 'Học vấn', 'Quốc gia', 'Tôn giáo', 'Tiểu sử'];
const rowX = G => m => [m.id, m.name, m.nameType, m.alias, m.gender, m.birth, m.status, m.death, m.gio, m.grave, m.father, m.mother, m.spouses.join(', '), m.relation, m.order || '', m.inClan ? 'Có' : 'Không', G.gen[m.id] || '', m.hometown, m.address, m.phone, m.email, m.job, m.education, m.country, m.religion, m.bio];
function importRows(rows, M) {
  const err = [], out = {}, cell = v => v instanceof Date ? `${pad(v.getDate())}-${pad(v.getMonth() + 1)}-${v.getFullYear()}` : String(v ?? '').trim(), key = Object.fromEntries(COLX.map(c => [norm(c), c])), map = {};
  const rs = rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [key[norm(k).trim()] || k, cell(v)]))).filter(r => r['Họ tên']);
  rs.forEach((r, i) => { const c = r['Mã'] || 'dong' + i; if (map[c]) err.push(`Mã "${c}" bị trùng`); map[c] = okId(c) && !/^dong/.test(c) ? (M[c] || /^m|^mau-/.test(c) ? c : 'm-' + c) : uid('m') + i; });
  const ref = c => map[c] || (M[c] ? c : '');
  rs.forEach((r, i) => {
    for (const k of ['Ngày sinh', 'Ngày mất']) if (r[k] && !parseDate(r[k])) err.push(`${r['Họ tên']}: ${k.toLowerCase()} "${r[k]}" chưa đúng`);
    for (const k of ['Mã cha', 'Mã mẹ']) if (r[k] && !ref(r[k])) err.push(`${r['Họ tên']}: không tìm thấy ${k.toLowerCase()} "${r[k]}"`);
    const id = map[r['Mã'] || 'dong' + i];
    out[id] = normMember({ ...(M[id] || {}), id, name: r['Họ tên'], nameType: r['Kiểu tên khác'], alias: r['Tên khác'], gender: r['Giới tính'], birth: r['Ngày sinh'], status: r['Trạng thái'] || (r['Ngày mất'] ? 'Đã mất' : 'Còn sống'), death: r['Ngày mất'], gio: r['Ngày giỗ (âm lịch)'], grave: r['Nơi an táng'], father: ref(r['Mã cha']), mother: ref(r['Mã mẹ']), spouses: (r['Mã vợ/chồng'] || '').split(/[,;]\s*/).map(ref).filter(Boolean), relation: r['Quan hệ'], order: r['Thứ tự con'], inClan: norm(r['Trong dòng họ']) !== 'khong', gen: r['Đời'], hometown: r['Quê quán'], address: r['Địa chỉ'], phone: r['Điện thoại'], email: r['Email'], job: r['Nghề nghiệp'], education: r['Học vấn'], country: r['Quốc gia'], religion: r['Tôn giáo'], bio: r['Tiểu sử'] });
  });
  const all = { ...M, ...out }; for (const id in out) { const seen = new Set(), st = [out[id].father, out[id].mother]; while (st.length) { const p = st.pop(); if (!p || seen.has(p)) continue; if (p === id) { err.push(`${out[id].name}: quan hệ cha con bị vòng lặp`); break; } seen.add(p); st.push(all[p]?.father, all[p]?.mother); } }
  return { out, err };
}
function bookDocx(st, G) {
  const c = st.config.clan || {}, B = [{ t: 'GIA PHẢ', b: 1, c: 1, sz: 56, color: '8B0000' }, { t: 'DÒNG HỌ ' + (c.name || '').toUpperCase(), b: 1, c: 1, sz: 40, color: '0F4068' }];
  for (const [k, v] of [['Nguyên quán', c.origin], ['Ngày giỗ tổ', c.gio && `${c.gio} (${(c.gioCal || 'Âm').toLowerCase()} lịch)`], ['Người lập', c.author], ['Số thành viên', `${G.all.length} người, ${G.maxGen} đời`]]) if (v) B.push({ t: `${k}: ${v}`, c: 1 });
  if (st.config.history?.text) { B.push({ t: 'Lịch sử dòng họ', h: 1, b: 1, sz: 32 }); st.config.history.text.split('\n').filter(Boolean).forEach(t => B.push({ t })); }
  for (let g = 1; g <= G.maxGen; g++) {
    B.push({ t: 'Đời thứ ' + g, h: 1, b: 1, sz: 32, color: '0F4068' });
    for (const m of G.all.filter(x => x.inClan && G.gen[x.id] === g)) {
      B.push({ t: m.name, h: 2, b: 1, sz: 26, after: 40 }); const add = (k, v) => v && B.push({ ind: 300, after: 30, runs: [[k + ': ', { b: 1 }], [v, {}]] }), gi = gioOf(m);
      add('Tên khác', m.alias); add('Giới tính', m.gender); add('Cha mẹ', [G.M[m.father]?.name, G.M[m.mother]?.name].filter(Boolean).join(' - ')); add('Sinh', show(m.birth)); if (m.status === 'Đã mất') { add('Mất', show(m.death)); add('Ngày giỗ', gi && `${gi.d}/${gi.m} âm lịch`); add('An táng', m.grave); }
      add('Vợ/chồng', G.spouses(m.id).map(s => s.name + ` (${life(s)})`).join('; ')); add('Các con', G.kids(m.id).map((k, i) => `${i + 1}. ${k.name}`).join('; ')); add('Nghề nghiệp', m.job); add('Tiểu sử', m.bio);
    }
  }
  return makeDocx(B);
}
function PersonCard({ m, G, onClick, cls = '', children, big }) {
  const g = gioOf(m);
  return html`<div className=${`pc ${cls} ${big ? 'big' : ''} ${m.status === 'Đã mất' ? 'dead' : ''}`} role="button" tabIndex="0" onClick=${onClick} onKeyDown=${e => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick())}>
    ${big ? html`<div><${Av} m=${m} w=${60} /><span><b>${m.name}</b><small>Ngày sinh: ${show(m.birth) || 'Không rõ'}</small>${m.status === 'Đã mất' && html`<small>Ngày mất: ${show(m.death) || 'Không rõ'}${g ? ` · giỗ ${g.d}/${g.m} âm` : ''}</small>`}<small>Quê quán: ${m.hometown || 'Chưa ghi'}</small><small>Đời ${G.gen[m.id] ?? '?'} · ${inlawLabel(m)}</small></span></div>` : html`<${Av} m=${m} /><span><b>${m.name}</b><small>${life(m)}</small><small>Đời ${G.gen[m.id] ?? '?'} · ${inlawLabel(m)}</small></span>`}${children}</div>`;
}
function ListPage({ arg }) {
  const st = useStore(), M = st.members, G = useMemo(() => buildGraph(M), [M]);
  const F0 = { q: '', gender: '', status: '', type: 'in', from: '', to: '', age: '', sort: 'gen', asc: true };
  const [f, sf] = useState({ ...F0, ...(arg || HOT.f || {}) }), [side, ss] = useState(true), [view, sv] = useState(pref.get('view', 'table')), [lim, sl] = useState(100), set = k => v => { sf(x => ({ ...x, [k]: v })); sl(100); };
  useEffect(() => { HOT.f = f; }, [f]);
  const L = useMemo(() => {
    const q = norm(f.q), r = G.all.filter(m => (!q || norm([m.name, m.alias, m.hometown, m.job, m.address, m.phone].join(' ')).includes(q)) && (!f.gender || m.gender === f.gender) && (!f.status || m.status === f.status) && (!f.type || (f.type === 'in') === m.inClan) && (!f.from || (G.gen[m.id] || 0) >= +f.from) && (!f.to || (G.gen[m.id] ?? 999) <= +f.to) && inAge(m, f.age));
    const s = f.asc ? 1 : -1; return r.sort(f.sort === 'gen' ? (a, b) => s * ((G.gen[a.id] ?? 999) - (G.gen[b.id] ?? 999)) || byGen(G)(a, b) : (a, b) => { const x = dkey(a.birth), y = dkey(b.birth); return x == null ? (y == null ? 0 : 1) : y == null ? -1 : s * (x - y); });
  }, [G, f]);
  const n = L.length, c = p => { const k = L.filter(p).length; return `${k} (${n ? Math.round(k / n * 100) : 0} %)`; }, cnt = {}; L.forEach(m => { const g = G.gen[m.id]; if (g) cnt[g] = (cnt[g] || 0) + 1; }); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  const alive = L.filter(m => m.status === 'Còn sống' && dkey(m.birth)).sort((a, b) => dkey(a.birth) - dkey(b.birth)), gens = Array.from({ length: G.maxGen }, (_, i) => [String(i + 1), 'Đời ' + (i + 1)]);
  const sort = k => () => sf(x => ({ ...x, sort: k, asc: x.sort === k ? !x.asc : true })), who = m => m ? html`<button className="link tap" onClick=${() => open('view', { id: m.id })}>${m.name}${ageOf(m) != null ? ` (${ageOf(m)} tuổi)` : ''}</button>` : 'Chưa có';
  return html`<div className="lst"><div className="lstm">
    <div className="fb"><${F} l="Từ khóa" type="search" v=${f.q} set=${set('q')} placeholder="Tên, quê quán, nghề nghiệp" /><${F} l="Giới tính" v=${f.gender} set=${set('gender')} opts=${opt(['Nam', 'Nữ', 'Không rõ'], 'Tất cả')} /><${F} l="Trạng thái" v=${f.status} set=${set('status')} opts=${opt(['Còn sống', 'Đã mất', 'Không rõ'], 'Tất cả')} /><${F} l="Loại thành viên" v=${f.type} set=${set('type')} opts=${[['', 'Tất cả'], ['in', 'Trong dòng họ'], ['out', 'Dâu / rể']]} /></div>
    <div className="row" style=${{ marginBottom: 8 }}><span>Sắp xếp:</span>${[['gen', 'Theo đời'], ['birth', 'Theo ngày sinh']].map(([k, t]) => html`<button key=${k} className=${'btn ' + (f.sort === k ? 'on' : '')} aria-pressed=${f.sort === k} onClick=${sort(k)}><${Ic} n=${f.sort === k && !f.asc ? 'down' : 'up'} />${t}</button>`)}
      <button className="btn" onClick=${() => { const v = view === 'table' ? 'card' : 'table'; sv(v); pref.set('view', v); }}>${view === 'table' ? 'Xem dạng thẻ' : 'Xem dạng bảng'}</button><button className="btn" onClick=${() => sf({ ...F0, type: '' })}>Bỏ lọc</button>
      <span className="right row"><button className="btn pri" onClick=${() => open('member')}><${Ic} n="plus" />Thêm thành viên</button><button className="btn" onClick=${() => open('export', { ids: L.map(m => m.id) })}><${Ic} n="file" />Xuất / nhập</button><button className="ib" aria-label=${side ? 'Ẩn thống kê' : 'Hiện thống kê'} title="Ẩn / hiện thống kê" onClick=${() => ss(!side)}><${Ic} n=${side ? 'right' : 'left'} /></button></span></div>
    ${!n ? html`<${Empty} t=${G.all.length ? 'Không có thành viên phù hợp bộ lọc' : 'Chưa có thành viên nào'}><span>${G.all.length ? 'Hãy đổi từ khóa hoặc bấm "Bỏ lọc".' : 'Bấm "Thêm thành viên" để bắt đầu.'}</span><//>`
      : view === 'card' ? html`<div className="cards">${L.slice(0, lim).map(m => html`<${PersonCard} key=${m.id} m=${m} G=${G} onClick=${() => open('view', { id: m.id })} />`)}</div>`
        : html`<table className="tb"><thead><tr><th>Đời</th><th>Họ tên</th><th>Giới tính</th><th>Ngày sinh</th><th>Trạng thái</th><th>Cha - mẹ</th><th></th></tr></thead><tbody>${L.slice(0, lim).map(m => html`<tr key=${m.id}><td data-l="Đời">${G.gen[m.id] ?? '?'}</td><td data-l="Họ tên"><button className=${'link tap row ' + (m.status === 'Đã mất' ? 'dead' : '')} style=${{ flexWrap: 'nowrap' }} onClick=${() => open('view', { id: m.id })}><${Av} m=${m} w=${28} />${m.name}</button></td><td data-l="Giới tính">${m.gender}</td><td data-l="Ngày sinh">${show(m.birth) || 'Không rõ'}</td><td data-l="Trạng thái"><span className=${'tag ' + (m.status === 'Đã mất' ? 'r' : 'g')}>${m.status}</span></td><td data-l="Cha - mẹ">${[M[m.father]?.name, M[m.mother]?.name].filter(Boolean).join(' - ')}</td><td data-l="" style=${{ whiteSpace: 'nowrap' }}><button className="ib" aria-label=${'Sửa ' + m.name} onClick=${() => open('member', { id: m.id })}><${Ic} n="edit" /></button><button className="ib" aria-label=${'Xóa ' + m.name} onClick=${() => deleteMember(m, G)}><${Ic} n="del" /></button></td></tr>`)}</tbody></table>`}
    ${n > lim && html`<p style=${{ textAlign: 'center', padding: 12 }}><button className="btn" onClick=${() => sl(lim + 100)}>Xem thêm (${n - lim} người)</button></p>`}</div>
    ${side && html`<aside className="lsts"><${F} l="Hiển thị từ đời" v=${f.from} set=${set('from')} opts=${[['', 'Tất cả'], ...gens]} /><${F} l="Hiển thị đến đời" v=${f.to} set=${set('to')} opts=${[['', 'Tất cả'], ...gens]} /><${F} l="Độ tuổi" v=${f.age} set=${set('age')} opts=${AGES} />
      <b>Tổng thành viên: ${n}</b><dl><dt>Nam:</dt><dd>${c(m => m.gender === 'Nam')}</dd><dt>Nữ:</dt><dd>${c(m => m.gender === 'Nữ')}</dd><dt>Không rõ:</dt><dd>${c(m => m.gender === 'Không rõ')}</dd><dt>Còn sống:</dt><dd>${c(m => m.status === 'Còn sống')}</dd><dt>Đã mất:</dt><dd>${c(m => m.status === 'Đã mất')}</dd></dl>
      ${top && html`<p>Đời ${top[0]} nhiều thành viên nhất gồm ${top[1]} thành viên (${Math.round(top[1] / n * 100)} %)</p>`}<p>Lớn tuổi nhất còn sống:<br/>${who(alive[0])}</p><p>Nhỏ tuổi nhất:<br/>${who(alive[alive.length - 1])}</p></aside>`}</div>`;
}
function ExportDlg({ ids, close }) {
  const st = useStore(), G = useMemo(() => buildGraph(st.members), [st.members]), [b, sb] = useState(''), L = (ids || []).map(i => st.members[i]).filter(Boolean), name = st.config.clan?.name || '', base = 'gia-pha-' + safe(name);
  const run = (k, fn) => async () => { sb(k); try { await fn(); } catch (e) { toast(e.message || 'Chưa xuất được tệp.', 'err'); } sb(''); };
  const B = [['xlsx', 'Excel danh sách đang lọc', `${L.length} thành viên, kèm mã để nhập lại`, async () => store.save(base + '.xlsx', await makeXlsx('Thành viên', COLX, L.map(rowX(G))))], ['docx', 'Word phả ký cả dòng họ', 'Chia theo từng đời, có tiểu sử', () => store.save('pha-ky-' + safe(name) + '.docx', bookDocx(st, G))],
    ['pdf', 'PDF danh sách đang lọc', 'Khổ A4 ngang, sẵn sàng in', async () => { await document.fonts.load('18px Roboto', 'Lê ắ'); store.save('danh-sach-' + safe(name) + '.pdf', await makePdf(tablePages('Danh sách thành viên dòng họ ' + name, `${L.length} thành viên · xuất ngày ${show(fmtDate(today()))}`, [['Đời', 60], ['Họ tên', 210], ['Giới tính', 90], ['Ngày sinh', 120], ['Ngày mất', 120], ['Cha - mẹ', 300], ['Vợ / chồng', 230], ['Quê quán', 230]], L.map(m => [G.gen[m.id] ?? '', m.name, m.gender, show(m.birth), show(m.death), [G.M[m.father]?.name, G.M[m.mother]?.name].filter(Boolean).join(' - '), G.spouses(m.id).map(s => s.name).join(', '), m.hometown])))); }]];
  const imp = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; sb('imp');
    try {
      const X = await getXLSX(), wb = X.read(await f.arrayBuffer(), { cellDates: true }), { out, err } = importRows(X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }), store.st.members), k = Object.keys(out).length;
      if (!k) throw new Error('Không tìm thấy dòng nào có cột "Họ tên".'); if (err.length) throw new Error('Tệp có lỗi: ' + err.slice(0, 3).join('; ') + (err.length > 3 ? ` và ${err.length - 3} lỗi khác` : ''));
      const up = Object.keys(out).filter(i => store.st.members[i]).length;
      if (await ask({ title: 'Nhập từ Excel', text: `Thêm mới ${k - up} người và cập nhật ${up} người đã có?`, ok: 'Nhập' }) && await store.commit(Object.entries(out).map(([id, data]) => ({ c: 'members', id, data })), `Đã nhập ${k} thành viên`)) close();
    } catch (x) { toast(x.message, 'err'); } sb('');
  };
  return html`<${Dialog} title="Xuất và nhập dữ liệu" onClose=${close}><div className="stack-v">${B.map(([k, t, d, fn]) => html`<div key=${k} className="card row"><span className="grow"><b>${t}</b><br/><span className="muted">${d}</span></span><button className="btn" disabled=${!!b || !G.all.length} onClick=${run(k, fn)}>${b === k ? 'Đang tạo…' : 'Xuất tệp'}</button></div>`)}
    <div className="card row"><span className="grow"><b>Nhập từ Excel</b><br/><span className="muted">Dùng đúng tên cột như tệp mẫu. Mã cha, mã mẹ dùng để nối quan hệ.</span></span><button className="btn" disabled=${!!b} onClick=${run('mau', async () => store.save('mau-nhap-thanh-vien.xlsx', await makeXlsx('Thành viên', COLX, [['1', 'Nguyễn Văn A', '', '', 'Nam', '1930', 'Đã mất', '20-11-1995', '', '', '', '', '2', '', 1, 'Có', 1], ['2', 'Trần Thị B', '', '', 'Nữ', '1934', 'Còn sống', '', '', '', '', '', '1', '', '', 'Không'], ['3', 'Nguyễn Văn C', '', '', 'Nam', '15-03-1960', 'Còn sống', '', '', '', '1', '2', '', 'Con đẻ', 1, 'Có']])))}>Tệp mẫu</button><label className="btn pri">${b === 'imp' ? 'Đang đọc…' : 'Chọn tệp'}<input id="f-nhap" type="file" accept=".xlsx,.xls,.csv" hidden onChange=${imp} /></label></div></div><//>`;
}
