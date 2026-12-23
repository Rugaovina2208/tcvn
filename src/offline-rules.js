// Quy tắc tự giữ tài liệu vừa mở (V-44) — không phụ thuộc trình duyệt để kiểm thử bằng Node.
export const AUTO_MAX = 5;
export const AUTO_BYTES = 100 * 1048576;

/** Các bản tự giữ cần bỏ: chỉ giữ `max` tài liệu mở gần nhất, tổng ≤ `bytes`. */
export function autoToDrop(meta, max = AUTO_MAX, bytes = AUTO_BYTES) {
  const autos = Object.entries(meta).filter(([, r]) => r.kind === 'auto').sort((a, b) => (b[1].openedAt ?? '').localeCompare(a[1].openedAt ?? ''));
  let sum = 0;
  return autos.filter(([, r], i) => { sum += r.size; return i > 0 && (i >= max || sum > bytes); }).map(([id]) => id);
}
