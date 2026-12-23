// Các câu hỏi khi đổi người dùng trên cùng một máy (V03-P1).
import { esc } from '../util.js';
import { ask } from './dialog.js';
import * as sync from '../sync.js';

/** Trên máy đang có tiến độ lúc chưa đăng nhập: có phải của người vừa đăng nhập không? → 'mine' | 'other' | null (huỷ) */
export function askOwner(who, g) {
  return ask({
    title: 'Đây là tiến độ của bạn?',
    html: `<p>Máy này đang có tiến độ đọc lưu từ lúc chưa đăng nhập: <b>${g.docs} tài liệu</b>${g.notes ? `, <b>${g.notes} ghi chú</b>` : ''}.</p>
      <p>Bạn vừa đăng nhập <b>${esc(who.email || who.name || 'Google')}</b>. Nếu là của bạn, webapp gộp vào tài khoản này. Nếu là của người khác, webapp để riêng, không gửi lên Drive của bạn.</p>`,
    actions: [{ id: 'mine', label: 'Của tôi, gộp vào' }, { id: 'other', label: 'Của người khác', kind: 'ghost' }],
  });
}

/** Đăng nhập lại nhưng chọn tài khoản khác → 'switch' | null */
export function askSwitch(who, oldEmail) {
  return ask({
    title: 'Chuyển sang tài khoản khác?',
    html: `<p>Máy này đang dùng tài khoản <b>${esc(oldEmail || 'cũ')}</b>, còn bạn vừa chọn <b>${esc(who.email || who.name || 'tài khoản khác')}</b>.</p>
      <p>Tiến độ, ghi chú của hai tài khoản được giữ riêng, không gộp vào nhau.</p>`,
    actions: [{ id: 'switch', label: 'Chuyển tài khoản' }],
  });
}

/** Đăng xuất: giữ hay xoá dữ liệu trên máy này; còn thay đổi chưa gửi thì cảnh báo. */
export async function signOutFlow() {
  const i = sync.info();
  const unsent = i.unsent || i.dirty;
  const v = await ask({
    title: 'Đăng xuất',
    html: `${unsent ? '<p class="ask-warn" role="alert"><b>Có tiến độ hoặc ghi chú trên máy này chưa gửi lên Drive.</b> Nên đồng bộ trước khi đăng xuất.</p>' : ''}
      <p><b>Giữ lại:</b> tiến độ, ghi chú được cất trên máy này và hiện lại khi bạn đăng nhập. Dùng cho máy của bạn.</p>
      <p><b>Xoá khỏi máy này:</b> dùng cho máy mượn, máy chung. Bản trên Google Drive vẫn còn.</p>`,
    actions: [
      ...(unsent ? [{ id: 'sync', label: 'Đồng bộ trước' }] : []),
      { id: 'keep', label: 'Đăng xuất, giữ lại', kind: unsent ? 'ghost' : '' },
      { id: 'erase', label: 'Đăng xuất, xoá khỏi máy này', kind: 'danger' },
    ],
  });
  if (v === 'sync') return i.status === 'login' ? sync.signIn(true) : sync.syncNow();
  if (v === 'keep') return sync.signOut();
  if (v === 'erase') {
    if (unsent) {
      const sure = await ask({
        title: 'Xoá cả phần chưa gửi?',
        html: '<p>Tiến độ, ghi chú <b>chưa gửi lên Drive</b> sẽ mất hẳn, không lấy lại được.</p>',
        actions: [{ id: 'yes', label: 'Vẫn xoá', kind: 'danger' }],
      });
      if (sure !== 'yes') return null;
    }
    return sync.signOut({ erase: true });
  }
  return null;
}
