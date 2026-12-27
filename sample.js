/* Dữ liệu mẫu: người trong danh sách là hư cấu, chỉ để thử chức năng */
'use strict';
function sampleData() {
  // mã, họ tên, giới, sinh, mất, cha, mẹ, vợ/chồng của, nghề
  const R = [
    [1, 'Lê Phúc An', 'Nam', '1838', '12-03-1905', 0, 0, 0, 'Thầy đồ'], [2, 'Trần Thị Hiền', 'Nữ', '1842', '05-09-1911', 0, 0, 1, 'Làm ruộng'],
    [3, 'Lê Phúc Khánh', 'Nam', '1862', '20-11-1931', 1, 2, 0, 'Thầy thuốc'], [4, 'Nguyễn Thị Mận', 'Nữ', '1866', '14-02-1938', 0, 0, 3, 'Dệt lụa'],
    [5, 'Lê Thị Lành', 'Nữ', '1865', '1940', 1, 2, 0, 'Buôn bán'], [6, 'Lê Phúc Thịnh', 'Nam', '1870', '03-07-1944', 1, 2, 0, 'Lý trưởng'], [7, 'Phạm Thị Tơ', 'Nữ', '1874', '28-12-1950', 0, 0, 6, 'Làm ruộng'],
    [8, 'Lê Văn Cẩn', 'Nam', '1889', '16-04-1960', 3, 4, 0, 'Thợ mộc'], [9, 'Đỗ Thị Nhài', 'Nữ', '1892', '09-10-1924', 0, 0, 8, 'Làm ruộng'], [10, 'Vũ Thị Thơm', 'Nữ', '1898', '22-01-1975', 0, 0, 8, 'Làm ruộng'],
    [11, 'Lê Thị Cúc', 'Nữ', '1894', '1972', 3, 4, 0, ''], [12, 'Lê Văn Đạt', 'Nam', '1899', '30-12-1978', 6, 7, 0, 'Giáo viên'], [13, 'Hoàng Thị Sen', 'Nữ', '1903', '17-06-1985', 0, 0, 12, 'Làm ruộng'],
    [14, 'Lê Văn Hòa', 'Nam', '10-02-1915', '08-01-1994', 8, 9, 0, 'Bộ đội'], [15, 'Bùi Thị Loan', 'Nữ', '1919', '26-12-2003', 0, 0, 14, 'Làm ruộng'],
    [16, 'Lê Văn Minh', 'Nam', '02-09-1926', '11-12-2009', 8, 10, 0, 'Kỹ sư'], [17, 'Ngô Thị Yến', 'Nữ', '1930', '19-05-2016', 0, 0, 16, 'Y tá'],
    [18, 'Lê Thị Hồng', 'Nữ', '1928', '25-08-2015', 12, 13, 0, 'Giáo viên'], [19, 'Lê Văn Quang', 'Nam', '15-07-1933', '04-01-2019', 12, 13, 0, 'Nhà báo'], [20, 'Trần Thị Liên', 'Nữ', '20-12-1937', '', 0, 0, 19, 'Nghỉ hưu'],
    [21, 'Lê Văn Sơn', 'Nam', '19-05-1944', '23-12-2021', 14, 15, 0, 'Bác sĩ'], [22, 'Nguyễn Thị Bích', 'Nữ', '08-03-1948', '', 0, 0, 21, 'Nghỉ hưu'],
    [23, 'Lê Thị Hương', 'Nữ', '14-01-1950', '', 14, 15, 0, 'Nghỉ hưu'], [24, 'Đặng Văn Tuấn', 'Nam', '30-04-1947', '', 0, 0, 23, 'Nghỉ hưu'],
    [25, 'Lê Quốc Dũng', 'Nam', '28-12-1958', '', 16, 17, 0, 'Kiến trúc sư'], [26, 'Phan Thị Mai', 'Nữ', '12-06-1962', '', 0, 0, 25, 'Kế toán'],
    [27, 'Lê Quang Huy', 'Nam', '05-01-1963', '', 19, 20, 0, 'Giảng viên'], [28, 'Trịnh Thu Hà', 'Nữ', '17-10-1967', '', 0, 0, 27, 'Dược sĩ'],
    [29, 'Lê Văn Nam', 'Nam', '11-12-1972', '', 21, 22, 0, 'Kinh doanh'], [30, 'Vũ Thanh Thủy', 'Nữ', '24-02-1975', '', 0, 0, 29, 'Giáo viên'], [31, 'Lê Thị Thu', 'Nữ', '03-08-1977', '', 21, 22, 0, 'Luật sư'],
    [32, 'Lê Minh Đức', 'Nam', '09-01-1987', '', 25, 26, 0, 'Lập trình viên'], [33, 'Hoàng Lan Anh', 'Nữ', '21-11-1990', '', 0, 0, 32, 'Thiết kế'],
    [34, 'Lê Hải Yến', 'Nữ', '16-12-1994', '', 27, 28, 0, 'Bác sĩ'], [35, 'Lê Quang Vinh', 'Nam', '07-07-1998', '', 27, 28, 0, 'Kỹ sư'],
    [36, 'Lê Gia Bảo', 'Nam', '13-04-2001', '', 29, 30, 0, 'Sinh viên'], [37, 'Lê Khánh Linh', 'Nữ', '30-12-2007', '', 29, 30, 0, 'Sinh viên'],
    [38, 'Lê Minh Khôi', 'Nam', '01-06-2016', '', 32, 33, 0, 'Học sinh'], [39, 'Lê An Nhiên', 'Nữ', '18-01-2021', '', 32, 33, 0, '']];
  const id = n => n ? 'mau-' + pad(n) : '', members = {}, home = 'Làng Đông (mẫu)', nth = {};
  for (const [n, name, gender, birth, death, f, m, s, job] of R) members[id(n)] = normMember({
    id: id(n), name, gender, birth, death, status: death ? 'Đã mất' : 'Còn sống', father: id(f), mother: id(m), spouses: s ? [id(s)] : [], inClan: !s, order: f ? (nth[f] = (nth[f] || 0) + 1) : 0,
    job, hometown: s ? '' : home, country: 'Việt Nam', sample: true, bio: n === 1 ? 'Thủy tổ của dòng họ trong bộ dữ liệu mẫu, mở lớp dạy chữ cho con em trong làng.' : ''
  });
  const T = today(), E = (i, title, cal, start, repeat, place, days = 1, note = '') => ({ id: 'mau-e' + i, title, cal, start, time: '08:00', days, repeat, place, note, sample: true });
  const events = Object.fromEntries([
    E(1, 'Họp mặt đầu xuân dòng họ', 'Âm', { d: 6, m: 1, y: T.y }, 'Hằng năm', 'Nhà thờ họ', 1, 'Dâng hương, chúc thọ, trao thưởng khuyến học'),
    E(2, 'Chạp mộ cuối năm', 'Âm', { d: 15, m: 12, y: T.y - 1 }, 'Hằng năm', 'Nghĩa trang dòng họ', 1),
    E(3, 'Họp hội đồng gia tộc', 'Dương', (({ d, m, y }) => ({ d, m, y }))(addDays(T, 2)), 'Không lặp', 'Nhà thờ họ', 1, 'Bàn kế hoạch tu sửa nhà thờ'),
    E(4, 'Đóng góp quỹ khuyến học', 'Dương', { d: 5, m: 1, y: T.y }, 'Hằng tháng', '', 1)].map(e => [e.id, e]));
  return { members, events, chiefs: { 'mau-c1': { id: 'mau-c1', member: 'mau-29', name: 'Lê Văn Nam', address: 'Hà Nội', birth: '11-12-1972', term: 'Từ 2021', sample: true }, 'mau-c2': { id: 'mau-c2', member: 'mau-21', name: 'Lê Văn Sơn', address: 'Hà Nội', birth: '19-05-1944', term: '1994 - 2021', sample: true } },
    config: { clan: { name: 'Lê (mẫu)', gen: '7', gio: '7/2', gioCal: 'Âm', author: 'Người lập mẫu', origin: home, sample: true },
      history: { text: 'Đây là đoạn lịch sử mẫu. Hãy bấm biểu tượng bút chì để thay bằng lịch sử thật của dòng họ.\n\nNên ghi: gốc tích và nơi phát tích, vị thủy tổ, các lần di cư, các chi phái, nhà thờ họ, gia huấn và những người có công với làng nước.' } } };
}
