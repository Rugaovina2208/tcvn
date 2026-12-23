// Kiểm tra data/hieu-luc.json với danh mục và chép các dòng ĐÃ DUYỆT vào từng tài liệu (V03-P3).

const STATES = ['con', 'sua-doi', 'het', 'chua-ro'];
const isUrl = (u) => typeof u === 'string' && /^https:\/\/\S+$/.test(u);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** Sửa thẳng `docs` (thêm hieuLuc). Trả về { errors, warnings, approved }. */
export function attachValidity(docs, cfg) {
  const errors = [];
  const warnings = [];
  const byId = new Map(docs.map((d) => [d.id, d]));
  const rows = cfg?.docs ?? {};
  const pending = [];
  let approved = 0;
  for (const [id, r] of Object.entries(rows)) {
    const at = `hieu-luc.json, ${r.soHieu ?? id}`;
    const doc = byId.get(id);
    if (!doc) { errors.push(`${at}: mã "${id}" không có trong danh mục`); continue; }
    if (doc.soHieu !== r.soHieu) { errors.push(`${at}: số hiệu không khớp danh mục ("${doc.soHieu}")`); continue; }
    if (r.duyet !== true) { pending.push(r.soHieu); continue; }
    const before = errors.length;
    if (!STATES.includes(r.tinhTrang)) errors.push(`${at}: tình trạng "${r.tinhTrang}" không hợp lệ`);
    let dateOk = false;
    try { dateOk = isDate(r.ngayTra); } catch { /* ngày không có thật */ }
    if (!dateOk) errors.push(`${at}: ngày tra "${r.ngayTra}" sai (cần dạng 2026-12-23)`);
    if (!r.nguon?.length || !r.nguon.every(isUrl)) errors.push(`${at}: thiếu nguồn hoặc nguồn không phải địa chỉ https`);
    for (const k of ['thayTheBoi', 'suaDoiBoi', 'lienQuan'])
      for (const x of r[k] ?? []) if (!x.soHieu || !isUrl(x.nguon)) errors.push(`${at}: mục ${k} thiếu số hiệu hoặc nguồn`);
    if (errors.length > before) continue;
    const { tinhTrang, thayTheBoi, suaDoiBoi, thayTheCho, lienQuan, ghiChu, nguon, ngayTra } = r;
    const out = { tinhTrang, thayTheBoi, suaDoiBoi, thayTheCho, lienQuan, ghiChu, nguon, ngayTra };
    doc.hieuLuc = Object.fromEntries(Object.entries(out).filter(([, v]) => v?.length));
    approved++;
  }
  const missing = docs.filter((d) => !rows[d.id]).map((d) => d.soHieu);
  if (missing.length) warnings.push(`Chưa tra hiệu lực: ${missing.join(', ')}`);
  if (pending.length) warnings.push(`Hiệu lực chưa duyệt (webapp không hiện): ${pending.join(', ')}`);
  return { errors, warnings, approved };
}
