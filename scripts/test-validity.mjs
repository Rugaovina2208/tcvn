// Kiểm thử tình trạng hiệu lực (V03-P3): npm run test:validity
import { readFile } from 'node:fs/promises';
import { attachValidity } from './validity-check.mjs';
import { validityKind, validityLabel, isStale, refLink, validitySections, validityBar, badgeHtml } from '../src/validity.js';

let bad = 0;
const check = (n, c) => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}`); };
const src = 'https://a.vn/x';
const doc = () => ({ id: 'a', soHieu: 'TCVN 1:2012' });
const row = (o = {}) => ({ soHieu: 'TCVN 1:2012', tinhTrang: 'het', thayTheBoi: [{ soHieu: 'TCVN 1:2026', nguon: src }], nguon: [src], ngayTra: '2026-12-23', duyet: true, ...o });
const run = (r, id = 'a') => { const d = doc(); return { d, ...attachValidity([d], { docs: { [id]: r } }) }; };

check('Dòng đã duyệt được chép vào tài liệu', run(row()).d.hieuLuc?.tinhTrang === 'het');
const p = run(row({ duyet: false }));
check('Dòng chưa duyệt: không chép, chỉ cảnh báo', !p.d.hieuLuc && !p.errors.length && p.warnings.length === 1);
check('Số hiệu không khớp → lỗi', run(row({ soHieu: 'TCVN 1:2013' })).errors.length === 1);
check('Số hiệu không khớp ở dòng chưa duyệt cũng báo lỗi', run(row({ soHieu: 'TCVN 1:2013', duyet: false })).errors.length === 1);
check('Mã không có trong danh mục → lỗi', run(row(), 'zz').errors.length === 1);
check('Tình trạng lạ → lỗi', run(row({ tinhTrang: 'abc' })).errors.length === 1);
check('Thiếu nguồn / nguồn không phải https → lỗi', run(row({ nguon: [] })).errors.length === 1 && run(row({ nguon: ['javascript:alert(1)'] })).errors.length === 1);
check('Ngày không có thật → lỗi', run(row({ ngayTra: '2026-13-45' })).errors.length === 1 && run(row({ ngayTra: undefined })).errors.length === 1);
check('Tài liệu chưa có dòng nào → cảnh báo', attachValidity([doc()], { docs: {} }).warnings.length === 1);

const cat = { taiLieu: [doc(), { id: 'b', soHieu: '207/2026/NĐ-CP' }] };
const with_ = (h) => ({ ...doc(), hieuLuc: { nguon: [src], ngayTra: '2026-12-23', ...h } });
check('Nhãn đỏ có tên bản thay thế', validityLabel(run(row()).d).text === 'Đã bị thay thế bởi TCVN 1:2026');
check('Hết hiệu lực không có bản thay', validityLabel(with_({ tinhTrang: 'het' })).text === 'Hết hiệu lực');
check('Nhãn vàng khi đã sửa đổi / chưa rõ', ['sua-doi', 'chua-ro'].every((t) => validityLabel(with_({ tinhTrang: t })).level === 'amber'));
check('Còn hiệu lực, chưa có thông tin: không nhãn', !badgeHtml(with_({ tinhTrang: 'con' })) && !badgeHtml(doc()) && !validityBar(doc(), cat));
check('Chưa có thông tin xếp vào "chua"', validityKind(doc()) === 'chua' && validityKind(with_({ tinhTrang: 'chua-ro' })) === 'chua');
check('Bảng bên nói rõ khi chưa có thông tin', validitySections(doc(), cat).includes('Chưa có thông tin đã kiểm tra'));
check('Đúng 6 tháng: chưa cũ; thêm 1 ngày: cũ', !isStale('2026-12-23', new Date(2027, 5, 23, 12)) && isStale('2026-12-23', new Date(2027, 5, 24, 12)));
check('Có trong thư viện → mở tại chỗ; chưa có → mở nguồn', refLink({ soHieu: '207/2026/NĐ-CP', nguon: src }, cat).includes('href="#/doc/b"') && refLink({ soHieu: 'X', nguon: src }, cat).includes('target="_blank"'));
check('Chữ lạ không chèn được HTML', !validitySections(with_({ tinhTrang: 'con', ghiChu: '<img src=x>' }), cat).includes('<img'));

const real = JSON.parse(await readFile(new URL('../public/data/documents.json', import.meta.url), 'utf8')).taiLieu;
const cfg = JSON.parse(await readFile(new URL('../data/hieu-luc.json', import.meta.url), 'utf8'));
const again = real.map(({ hieuLuc, ...d }) => d);
const res = attachValidity(again, cfg);
check('hieu-luc.json thật khớp danh mục', res.errors.length === 0);
check('Danh mục đang dùng bản hiệu lực mới nhất (nếu sai: chạy npm run catalog)', JSON.stringify(again.map((d) => d.hieuLuc ?? null)) === JSON.stringify(real.map((d) => d.hieuLuc ?? null)));
console.log(bad ? `\n${bad} mục SAI` : '\nTất cả đạt');
process.exit(bad ? 1 : 0);
