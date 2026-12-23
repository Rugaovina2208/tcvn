// Tình trạng hiệu lực của tài liệu (V03-P3). Dữ liệu đã duyệt nằm ở doc.hieuLuc trong documents.json,
// do `npm run catalog` chép từ data/hieu-luc.json. Chỉ để NHẮC kiểm tra lại, không thay cho tra cứu chính thức.
// Phần chữ thuần (không đụng DOM) để kiểm thử được bằng Node.

import { esc } from './util.js';

export const STALE_MONTHS = 6;

/** Các mục lọc ở Thư viện. "chua" gồm cả tài liệu chưa có dòng nào được duyệt. */
export const VALIDITY = [
  { id: 'con', name: 'Còn hiệu lực' },
  { id: 'sua-doi', name: 'Đã có sửa đổi' },
  { id: 'het', name: 'Hết hiệu lực' },
  { id: 'chua', name: 'Chưa có thông tin' },
];

export function validityKind(doc) {
  const t = doc.hieuLuc?.tinhTrang;
  return t === 'con' || t === 'sua-doi' || t === 'het' ? t : 'chua';
}

/** Nhãn cảnh báo, hoặc null nếu không cần cảnh báo (còn hiệu lực / chưa có thông tin đã duyệt). */
export function validityLabel(doc) {
  const h = doc.hieuLuc;
  const names = (a) => a.map((x) => x.soHieu).join(', ');
  if (h?.tinhTrang === 'het')
    return { level: 'red', text: h.thayTheBoi?.length ? `Đã bị thay thế bởi ${names(h.thayTheBoi)}` : 'Hết hiệu lực' };
  if (h?.tinhTrang === 'sua-doi') return { level: 'amber', text: h.suaDoiBoi?.length ? `Đã có ${names(h.suaDoiBoi)}` : 'Đã có sửa đổi' };
  if (h?.tinhTrang === 'chua-ro') return { level: 'amber', text: 'Cần kiểm tra hiệu lực' };
  return null;
}

/** Quá 6 tháng chưa tra lại? ngayTra dạng "2026-12-23". */
export function isStale(ngayTra, now = new Date()) {
  const [y, m, d] = ngayTra.split('-').map(Number);
  return now > new Date(y, m - 1 + STALE_MONTHS, d, 23, 59, 59);
}

export const viDate = (ngay) => ngay.split('-').reverse().join('/');

export function badgeHtml(doc) {
  const l = validityLabel(doc);
  return l ? `<div class="vbadge v-${l.level}">${esc(l.text)}</div>` : '';
}

/** Có trong thư viện → mở ngay tại đây; chưa có → mở trang nguồn ở tab mới. */
export function refLink(ref, cat) {
  const d = cat.taiLieu.find((x) => x.soHieu === ref.soHieu);
  if (d) return `<a href="#/doc/${encodeURIComponent(d.id)}">${esc(ref.soHieu)}</a>`;
  return `<a href="${esc(ref.nguon)}" target="_blank" rel="noopener">${esc(ref.soHieu)} ↗</a>`;
}

const STATE_NAME = { con: 'Còn hiệu lực', 'sua-doi': 'Còn hiệu lực, đã có sửa đổi', het: 'Hết hiệu lực', 'chua-ro': 'Cần kiểm tra hiệu lực' };

/** Mục "Hiệu lực" và "Văn bản liên quan" ở bảng bên của Trình đọc. */
export function validitySections(doc, cat) {
  const h = doc.hieuLuc;
  if (!h)
    return `<section class="psec" aria-labelledby="hl-h"><h3 id="hl-h" class="plabel">Hiệu lực</h3>
      <p class="muted">Chưa có thông tin đã kiểm tra. Hãy tự tra cứu trước khi áp dụng vào hồ sơ.</p></section>`;
  const l = validityLabel(doc);
  const refs = (title, a) => (a?.length ? `<p>${title}: ${a.map((r) => refLink(r, cat)).join(', ')}</p>` : '');
  const related = (h.lienQuan ?? []).map((r) => {
    const inLib = cat.taiLieu.some((x) => x.soHieu === r.soHieu);
    return `<li>${refLink(r, cat)}${r.ten ? ` <span>${esc(r.ten)}</span>` : ''}${inLib ? '' : ' <span class="muted">(chưa có trong thư viện)</span>'}</li>`;
  });
  return `<section class="psec vsec" aria-labelledby="hl-h">
      <h3 id="hl-h" class="plabel">Hiệu lực</h3>
      <div class="vbadge v-${l?.level ?? 'green'}">${STATE_NAME[h.tinhTrang]}</div>
      ${refs('Thay thế bởi', h.thayTheBoi)}${refs('Sửa đổi bởi', h.suaDoiBoi)}
      ${h.thayTheCho?.length ? `<p>Thay thế cho: ${h.thayTheCho.map(esc).join(', ')}</p>` : ''}
      ${h.ghiChu ? `<p>${esc(h.ghiChu)}</p>` : ''}
      <p class="muted">Tra ngày ${viDate(h.ngayTra)} · Nguồn: ${h.nguon.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="Nguồn ${i + 1} (tab mới)">${i + 1} ↗</a>`).join(' ')}</p>
      ${isStale(h.ngayTra) ? `<p class="v-stale">Đã quá ${STALE_MONTHS} tháng chưa tra lại, thông tin có thể đã cũ.</p>` : ''}
      <p class="muted">Chỉ để nhắc. Kiểm tra lại trước khi áp dụng vào hồ sơ.</p>
    </section>
    ${related.length ? `<section class="psec vsec" aria-labelledby="lq-h"><h3 id="lq-h" class="plabel">Văn bản liên quan</h3><ul class="vlist">${related.join('')}</ul></section>` : ''}`;
}

/** Dải cảnh báo dưới thanh trên của Trình đọc (chỉ khi có nhãn đỏ / vàng). */
export function validityBar(doc, cat) {
  const l = validityLabel(doc);
  if (!l) return '';
  const h = doc.hieuLuc;
  const refs = h.tinhTrang === 'het' ? h.thayTheBoi : h.suaDoiBoi;
  const lead = !refs?.length ? esc(l.text) : `${h.tinhTrang === 'het' ? 'Đã bị thay thế bởi' : 'Đã có'} ${refs.map((r) => refLink(r, cat)).join(', ')}`;
  return `<div class="rvalid v-${l.level}" id="validBar" role="note"><span><b>${lead}</b> · tra ngày ${viDate(h.ngayTra)}</span>
    <button type="button" class="ib" data-vclose aria-label="Ẩn cảnh báo hiệu lực" title="Ẩn">✕</button></div>`;
}
