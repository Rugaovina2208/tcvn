// Tiện ích dùng chung.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Chống chèn HTML khi đưa chữ vào innerHTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** "hôm nay", "hôm qua", "3 ngày trước", "2 tuần trước"… */
export function timeAgo(iso, now = Date.now()) {
  if (!iso) return '';
  const day = 86400000;
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const t = new Date(iso).getTime();
  if (t >= startOfToday) return 'hôm nay';
  const days = Math.ceil((startOfToday - t) / day);
  if (days <= 1) return 'hôm qua';
  if (days < 7) return `${days} ngày trước`;
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}
