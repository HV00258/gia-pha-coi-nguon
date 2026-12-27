/* Khung ứng dụng, đăng nhập, điều hướng */
'use strict';
const NAV = [['tree', 'Phả hệ'], ['clan', 'Thông tin dòng họ'], ['list', 'Danh sách thành viên'], ['events', 'Sự kiện'], ['system', 'Hệ thống'], ['info', 'Thông tin - Hỗ trợ'], ['update', 'Kiểm tra cập nhật'], ['lock', 'Khóa màn hình'], ['key', 'Đổi mật khẩu'], ['help', 'Hướng dẫn sử dụng']];
const DLG = { offer: p => html`<${window.DESKTOP.Offer} ...${p} />`, member: MemberForm, view: MemberView, export: ExportDlg, clan: ClanForm, chief: ChiefForm, history: HistoryForm, caption: Caption, photo: PhotoView, note: NoteForm, event: EventForm, backup: BackupForm, account: Account, pw2: p => html`<${window.DESKTOP.sync.Password} ...${p} />`, join: p => html`<${window.DESKTOP.sync.Join} ...${p} />`, online: p => window.DESKTOP?.sync?.cfg ? html`<${window.DESKTOP.sync.Dialog} ...${p} />` : window.DESKTOP ? html`<${window.DESKTOP.License} ...${p} />` : html`<${Online} ...${p} />`, update: ({ close }) => html`<${Dialog} title="Cập nhật" onClose=${close} foot=${html`<button className=${window.DESKTOP ? "btn" : "btn pri"} onClick=${close}>${window.DESKTOP ? (window.DESKTOP.up?.next ? "Để sau" : "Đóng") : "Đồng ý"}</button>`}><${UpdateInfo} /><//>` };
const acc = st => st.config.account || { user: 'admin' };
async function checkLogin(u, p) { const a = acc(store.st); return u.trim().toLowerCase() === a.user.toLowerCase() && (a.hash ? await hashPw(p, a.salt) === a.hash : p === 'admin'); }
const session = { get: () => { try { return sessionStorage.getItem('coinguon.in') || localStorage.getItem('coinguon.in'); } catch { return HOT.in; } }, set: (v, keep) => { HOT.in = v; try { sessionStorage.removeItem('coinguon.in'); localStorage.removeItem('coinguon.in'); if (v) (keep ? localStorage : sessionStorage).setItem('coinguon.in', v); } catch { } } };
const stamp = st => acc(st).salt || 'goc';

function Login({ enter }) {
  const st = useStore(), [u, su] = useState(''), [p, sp] = useState(''), [keep, sk] = useState(false), [err, se] = useState(''), [b, sb] = useState(false), def = !acc(st).hash;
  const go = async e => { e.preventDefault(); sb(true); try { if (await checkLogin(u, p)) { session.set(stamp(st), keep); enter(); } else se('Tên đăng nhập hoặc mật khẩu chưa đúng.'); } catch { se('Trình duyệt này không hỗ trợ kiểm tra mật khẩu.'); } sb(false); };
  const forgot = async () => {
    if (def) return ask({ title: 'Thông tin đăng nhập', text: 'Ứng dụng đang dùng tài khoản mặc định: tên đăng nhập admin, mật khẩu admin.', ok: 'Đã hiểu' });
    if (!store.canEdit || !store.canWrite) return ask({ title: 'Quên mật khẩu', text: 'Chỉ chủ sở hữu hoặc người chỉnh sửa mới đặt lại được. Hãy nhờ người đã chia sẻ gia phả này cho bạn.', ok: 'Đã hiểu' });
    if (await ask({ title: 'Đặt lại đăng nhập', text: 'Đưa tên đăng nhập và mật khẩu về admin / admin? Dữ liệu gia phả không thay đổi.', ok: 'Đặt lại' })) store.commit([{ c: 'config', id: 'account', data: null }], 'Đã đặt lại về admin / admin', { noUndo: true });
  };
  return html`<div className="login"><div className="win"><header>Gia Phả Cội Nguồn - Đăng nhập</header><${Art} cls="art" /><form onSubmit=${go}><${F} l=${'Tên đăng nhập' + (def ? ' (mặc định admin)' : '')} id="dn-ten" v=${u} set=${su} autoCapitalize="none" autoFocus /><${F} l=${'Mật khẩu' + (def ? ' (mặc định admin)' : '')} id="dn-mk" type="password" v=${p} set=${sp} err=${err} />
    <label className="chk"><input type="checkbox" id="dn-nho" checked=${keep} onChange=${e => sk(e.target.checked)} />Ghi nhớ đăng nhập trên máy này</label><button className="btn pri" style=${{ minHeight: 46 }} disabled=${b}>${b ? 'Đang kiểm tra…' : 'ĐĂNG NHẬP'}</button><button type="button" className="link tap" style=${{ textAlign: 'center' }} onClick=${forgot}>Quên tên đăng nhập hoặc mật khẩu</button></form></div></div>`;
}
function Account({ close }) {
  const def = !!window.DESKTOP?.sync?.cfg && !acc(store.st).hash, [v, sv] = useState({ u: acc(store.st).user, o: def ? 'admin' : '', n: '', r: '' }), [e, se] = useState({}), [b, sb] = useState(false), S = k => x => { sv({ ...v, [k]: x }); se({}); };
  const go = async () => {
    const er = {}; if (v.u.trim().length < 3) er.u = 'Ít nhất 3 ký tự'; if (v.n.length < 6) er.n = 'Ít nhất 6 ký tự'; if (v.n !== v.r) er.r = 'Hai mật khẩu mới chưa giống nhau'; sb(true);
    if (!await checkLogin(acc(store.st).user, v.o)) er.o = 'Mật khẩu hiện tại chưa đúng'; se(er);
    if (!Object.keys(er).length) { const salt = uid('s') + uid(''), hash = await hashPw(v.n, salt); if (await store.commit([{ c: 'config', id: 'account', data: { user: v.u.trim(), salt, hash } }], 'Đã cập nhật thông tin đăng nhập', { noUndo: true })) { session.set(salt, false); close(); } } sb(false);
  };
  return html`<${Dialog} title="Thay đổi mật khẩu" onClose=${close} foot=${html`<button className="btn pri" disabled=${b} onClick=${go}>CẬP NHẬT</button><button className="btn" onClick=${close}>QUAY LẠI</button>`}><h3 style=${{ textAlign: 'center', fontSize: 22, marginBottom: 14 }}>Đổi thông tin người dùng</h3><div className="stack-v"><${F} l="Tên đăng nhập" v=${v.u} set=${S('u')} err=${e.u} />${!def && html`<${F} l="Mật khẩu hiện tại" type="password" v=${v.o} set=${S('o')} err=${e.o} />`}<${F} l="Mật khẩu mới" type="password" v=${v.n} set=${S('n')} err=${e.n} /><${F} l="Xác nhận mật khẩu mới" type="password" v=${v.r} set=${S('r')} err=${e.r} /><p className="muted">Đây là khóa màn hình, không mã hóa dữ liệu. Đừng dùng lại mật khẩu ngân hàng hay email.</p></div><//>`;
}
function Online({ close }) {
  const st = useStore();
  return html`<${Dialog} title="Gia phả trực tuyến" onClose=${close} foot=${html`<button className="btn" onClick=${() => { close(); nav('help'); }}>Xem hướng dẫn chia sẻ</button><button className="btn pri" onClick=${close}>Đóng</button>`}><div className="stack-v"><p>${store.mode === 'db' ? 'Gia phả này đang được lưu trực tuyến. Khi nhiều người cùng mở, thay đổi của người này sẽ hiện ở máy người kia.' : 'Bản đang mở chỉ lưu trong trình duyệt của máy này nên người khác chưa xem được.'}</p><p><b>${Object.keys(st.members).length}</b> thành viên. Quyền của bạn: <b>${store.canWrite ? 'xem và chỉnh sửa' : 'chỉ xem'}</b>.</p><p>Muốn mời người thân, dùng nút <b>Share</b> của Artifact ở phía trên ứng dụng rồi chọn quyền cho từng người. Khi chưa chia sẻ, chỉ mình bạn mở được.</p></div><//>`;
}
function App() {
  const st = useStore(), [inn, si] = useState(false), [pg, sp] = useState({ page: HOT.page, arg: HOT.arg, n: 0 }), [dl, sd] = useState(HOT.dlg), [side, ss] = useState(false), ready = store.mode === 'db' || store.mode === 'local';
  HOT.dlg = dl; HOT.page = pg.page;
  window.__nav = (page, arg) => { sd([]); HOT.f = arg || HOT.f; sp(p => ({ page, arg, n: p.n + 1 })); }; window.__open = (t, p) => sd(d => [...d, { t, p, k: uid('d') }]);
  useEffect(() => { if (ready && (session.get() === stamp(st) || (window.DESKTOP?.sync?.cfg && !acc(st).hash))) si(true); }, [ready]);
  if (!ready) return html`<div className="boot"><b>Gia Phả Cội Nguồn</b><span>${store.mode === 'error' ? 'Không mở được kho dữ liệu. Có thể quyền truy cập của bạn đã thay đổi.' : store.stale ? 'Kho dữ liệu trả lời chậm, ứng dụng vẫn đang thử lại…' : 'Đang tải dữ liệu gia phả…'}</span></div>`;
  if (!inn) return html`<${React.Fragment}><${Login} enter=${() => si(true)} /><${Asker} /><//>`;
  const go = k => { ss(innerWidth > 640 && side); if (k === 'update') open('update'); else if (k === 'key') open('account'); else if (k === 'lock' && window.DESKTOP?.sync?.cfg && !acc(st).hash) { toast('Hãy đặt mật khẩu khóa màn hình trước.'); open('account'); } else if (k === 'lock') { session.set(''); sd([]); si(false); } else { if (k === 'list') HOT.f = null; nav(k); } };
  const c = st.config.clan || {}, title = pg.page === 'tree' ? (c.name ? `Gia phả dòng họ ${c.name}` : 'Gia phả dòng họ') : NAV.find(n => n[0] === pg.page)[1], S = window.DESKTOP?.sync?.cfg ? window.DESKTOP.sync.label() : store.busy ? ['w', 'Đang lưu…'] : store.stale ? ['e', 'Chưa đồng bộ'] : store.mode === 'local' ? ['w', 'Lưu trên máy này'] : ['', store.canWrite ? window.DESKTOP ? 'Đã lưu' : 'Đã lưu trực tuyến' : 'Chỉ xem'];
  const PG = { tree: TreePage, clan: ClanPage, list: ListPage, events: EventsPage, system: SystemPage, info: InfoPage, help: HelpPage }[pg.page];
  return html`<div className="app"><header className="top"><button className="ib" aria-label="Mở menu" aria-expanded=${side} onClick=${() => ss(!side)}><${Ic} n="menu" /></button><h1 className="grow">${title}</h1><span className=${'save ' + S[0]} title=${S[1]} role="status"><i></i><span>${S[1]}</span></span><button className="ib" aria-label="Hoàn tác thao tác gần nhất" title=${store.undo.length ? 'Hoàn tác: ' + store.undo[store.undo.length - 1].label : 'Chưa có gì để hoàn tác'} disabled=${!store.undo.length} onClick=${() => store.undoLast()}><${Ic} n="undo" /></button><button className="online" aria-label=${window.DESKTOP ? 'Bản quyền' : 'Gia phả trực tuyến'} onClick=${() => open('online')}>${window.DESKTOP ? html`<${NavIcon} n="key" />` : html`<svg viewBox="0 0 40 30" aria-hidden="true"><path d="M10 26a8 8 0 010-16 11 11 0 0121-2 9 9 0 01-1 18z" fill="#e9b98a"/><path d="M20 23v-9m-4 4l4-4 4 4" stroke="#9c3123" strokeWidth="2.500" fill="none"/></svg>`}<span>${window.DESKTOP ? window.DESKTOP.sync?.cfg ? 'TÀI KHOẢN' : 'BẢN QUYỀN' : 'GIA PHẢ TRỰC TUYẾN'}</span></button></header>
    ${hasSample(st) ? html`<div className="note"><span className="grow">Đang có dữ liệu mẫu, các nhân vật mẫu là hư cấu.</span><button className="link tap" onClick=${clearSample}>Xóa dữ liệu mẫu</button></div>` : html`<div style=${{ gridColumn: '1/-1' }}></div>`}
    ${side && html`<button className="shade" aria-label="Đóng menu" onClick=${() => ss(false)}></button>`}<nav className=${'side ' + (side ? 'open' : '')} aria-label="Menu chính">${NAV.map(([k, t]) => html`<button key=${k} className=${pg.page === k ? 'on' : ''} title=${t} aria-label=${t} aria-current=${pg.page === k ? 'page' : undefined} onClick=${() => go(k)}><${NavIcon} n=${k} />${k === 'update' && window.DESKTOP?.up?.next && html`<i className="dot" title="Có bản mới"></i>`}${side && html`<span>${t}</span>`}</button>`)}</nav>
    <main key=${pg.page + pg.n}><${PG} arg=${pg.arg} /></main>
    <nav className="mob" aria-label="Menu nhanh">${[['tree', 'Phả hệ'], ['clan', 'Dòng họ'], ['list', 'Thành viên'], ['events', 'Sự kiện'], ['system', 'Hệ thống']].map(([k, t]) => html`<button key=${k} className=${pg.page === k ? 'on' : ''} onClick=${() => go(k)}><${NavIcon} n=${k} />${t}</button>`)}</nav>
    ${dl.map(({ t, p, k }) => { const D = DLG[t]; return html`<${D} key=${k} ...${p} close=${() => sd(d => d.filter(x => x.k !== k))} />`; })}<${Asker} /></div>`;
}
function start(d) {
  if (d && typeof d === 'object' && d.page) Object.assign(HOT, d);
  window.claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify(HOT)));
  ReactDOM.createRoot(document.getElementById('root')).render(html`<${React.Fragment}><${App} /><${Toaster} /><//>`); store.start();
}
window.DESKTOP ? window.DESKTOP.boot(start) : window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
