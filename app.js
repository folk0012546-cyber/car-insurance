// คุมประกันรถ & พ.ร.บ. — PWA + Firebase (Auth, Realtime DB, Cloud Messaging)
(() => {
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LV = ['หมดอายุแล้ว', 'เหลือ ≤ 3 วัน', 'เหลือ ≤ 15 วัน', 'เหลือ ≤ 1 เดือน', 'ปกติ'];

firebase.initializeApp(self.FIREBASE_CONFIG);
const auth = firebase.auth(), db = firebase.database();
let user = null, ref = null, data = [], filt = { lvl: '', q: '', type: '' }, editId = null, swReg = null;

// ---------- วันที่ ----------
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const pd = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const th = s => { const d = pd(s); return d ? d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'; };
const days = r => Math.round((pd(r.end) - today()) / 864e5);
const lvl = r => { const n = days(r); return n < 0 ? 0 : n <= 3 ? 1 : n <= 15 ? 2 : n <= 30 ? 3 : 4; };
const money = n => (n || n === 0) && n !== '' ? Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); };

// ---------- เข้าสู่ระบบ ----------
$('#loginBtn').onclick = async () => {
  const p = new firebase.auth.GoogleAuthProvider();
  try { await auth.signInWithPopup(p); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) { try { await auth.signInWithRedirect(p); } catch (e2) { $('#loginErr').textContent = e2.message; } }
    else if (e.code !== 'auth/popup-closed-by-user') $('#loginErr').textContent = 'เข้าสู่ระบบไม่สำเร็จ: ' + e.message;
  }
};
auth.getRedirectResult().catch(e => { $('#loginErr').textContent = e.message; });
auth.onAuthStateChanged(u => {
  user = u;
  $('#login').hidden = !!u; $('#app').hidden = !u; $('#addBtn').hidden = !u;
  if (ref) ref.off();
  if (!u) { data = []; return; }
  $('#who').textContent = 'บัญชี: ' + (u.email || u.displayName || '');
  ref = db.ref('users/' + u.uid + '/policies');
  ref.on('value', s => { const v = s.val() || {}; data = Object.keys(v).map(k => ({ ...v[k], id: k })); render(); },
    e => toast('อ่านข้อมูลไม่ได้: ' + e.message));
  initPush(false);
});

// ---------- แสดงผล ----------
$('#today').textContent = 'วันนี้ ' + today().toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const dLabel = n => n < 0 ? 'วันที่เกิน' : n === 0 ? 'หมดวันนี้' : 'วัน';
const card = r => {
  const n = days(r), L = lvl(r);
  return `<div class="item"><div class="d L${L}"><b>${Math.abs(n)}</b><span>${dLabel(n)}</span></div>
  <div class="t"><strong>${esc(r.plate)} · ${esc(r.type)}</strong>
  <span>${esc(r.car)}${r.owner ? ' · ' + esc(r.owner) : ''}</span>
  <span class="note">${esc(r.insurer)}${r.no ? ' · ' + esc(r.no) : ''}</span>
  <span class="note">หมด ${th(r.end)}${r.premium !== '' && r.premium != null ? ' · เบี้ย ' + money(r.premium) : ''}</span>
  <div class="row">${L < 4 ? `<button class="chip pri" data-renew="${esc(r.id)}">ต่ออายุแล้ว +1 ปี</button>` : ''}<button class="chip" data-edit="${esc(r.id)}">แก้ไข</button></div></div></div>`;
};
function render() {
  const cnt = [0, 0, 0, 0, 0]; data.forEach(r => cnt[lvl(r)]++);
  $('#tiles').innerHTML = [0, 1, 2, 3].map(i => `<button class="tile L${i}${filt.lvl === String(i) ? ' on' : ''}" data-l="${i}"><b>${cnt[i]}</b><span>${LV[i]}</span></button>`).join('');
  const due = data.filter(r => lvl(r) < 4).sort((a, b) => days(a) - days(b));
  $('#queue').innerHTML = due.length ? due.map(card).join('') : '<div class="empty">ไม่มีกรมธรรม์ที่จะหมดอายุใน 30 วัน</div>';
  const q = filt.q.toLowerCase();
  const rows = data.filter(r => (filt.lvl === '' || String(lvl(r)) === filt.lvl)
    && (!filt.type || (filt.type === 'cmi' ? r.type === 'พ.ร.บ.' : r.type !== 'พ.ร.บ.'))
    && (!q || [r.plate, r.prov, r.car, r.owner, r.insurer, r.no, r.note].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => days(a) - days(b));
  $('#all').innerHTML = rows.length ? rows.map(card).join('') : `<div class="empty">${data.length ? 'ไม่พบรายการ' : 'ยังไม่มีกรมธรรม์ — กดปุ่ม + มุมขวาล่างเพื่อเพิ่ม'}</div>`;
  if (navigator.setAppBadge) (due.length ? navigator.setAppBadge(due.length) : navigator.clearAppBadge()).catch(() => {});
}
setInterval(render, 36e5);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

// ---------- ฟอร์ม ----------
const dlg = $('#dlg'), frm = $('#frm');
function openForm(r) {
  editId = r ? r.id : null; frm.reset();
  $('#dlgTitle').textContent = r ? 'แก้ไขกรมธรรม์' : 'เพิ่มกรมธรรม์'; $('#delBtn').hidden = !r;
  if (r) for (const el of frm.elements) if (el.name && r[el.name] != null) el.value = r[el.name];
  dlg.showModal();
}
frm.addEventListener('submit', async e => {
  e.preventDefault();
  const o = {}; for (const el of frm.elements) if (el.name) o[el.name] = el.value.trim();
  o.premium = o.premium === '' ? '' : Number(o.premium);
  if (o.start && o.end < o.start) { toast('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม'); return; }
  o.updated = Date.now();
  try { editId ? await ref.child(editId).update(o) : await ref.push(o); dlg.close(); toast(editId ? 'แก้ไขแล้ว' : 'เพิ่มแล้ว'); }
  catch (err) { toast('บันทึกไม่สำเร็จ: ' + err.message); }
});
$('#cancel').onclick = () => dlg.close();
$('#addBtn').onclick = () => openForm(null);
$('#delBtn').onclick = () => { const r = data.find(x => x.id === editId); dlg.close(); confirmBox(`ลบ ${r.plate} · ${r.type} ?`, () => ref.child(r.id).remove().then(() => toast('ลบแล้ว'))); };

function confirmBox(msg, fn) { $('#cfmMsg').textContent = msg; const c = $('#cfm'); c.showModal(); $('#cfmYes').onclick = () => { c.close(); fn(); }; $('#cfmNo').onclick = () => c.close(); }

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.classList.contains('tile')) { filt.lvl = filt.lvl === t.dataset.l ? '' : t.dataset.l; render(); return; }
  const id = t.dataset.edit || t.dataset.renew; if (!id) return;
  const r = data.find(x => x.id === id); if (!r) return;
  if (t.dataset.edit) openForm(r);
  if (t.dataset.renew) {
    const e2 = pd(r.end); e2.setFullYear(e2.getFullYear() + 1); const ne = iso(e2);
    confirmBox(`ต่ออายุ ${r.plate} · ${r.type}\nงวดใหม่ ${th(r.end)} – ${th(ne)}\n(แก้เลขกรมธรรม์/เบี้ยใหม่ได้ที่ปุ่มแก้ไข)`, () =>
      ref.child(r.id).update({ start: r.end, end: ne, note: ((r.note ? r.note + ' | ' : '') + 'ต่ออายุ ' + th(r.end)).slice(0, 300), updated: Date.now() }).then(() => toast('ต่ออายุแล้ว')));
  }
});
$('#q').addEventListener('input', e => { filt.q = e.target.value; render(); });
$('#fType').addEventListener('change', e => { filt.type = e.target.value; render(); });

// ---------- แจ้งเตือน (Firebase Cloud Messaging) ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function banner(text, btn) { $('#ntfBanner').hidden = !text; $('#ntfText').textContent = text || ''; $('#ntfBtn').hidden = !btn; }

async function initPush(ask) {
  if (isIOS && !standalone) { banner('iPhone: กดปุ่มแชร์ ⬆ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดแอปจากไอคอนนั้น จึงจะรับแจ้งเตือนได้', false); return; }
  if (!('serviceWorker' in navigator) || !('Notification' in window) || !(await firebase.messaging.isSupported())) { banner('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน — ลองใช้ Chrome (Android) หรือ Safari จากหน้าจอโฮม (iPhone)', false); return; }
  try { swReg = await navigator.serviceWorker.register('./firebase-messaging-sw.js'); await navigator.serviceWorker.ready; } catch (e) { banner('ติดตั้ง service worker ไม่ได้: ' + e.message, false); return; }
  if (Notification.permission === 'denied') { banner('การแจ้งเตือนถูกปิดไว้ — เปิดได้ที่ ตั้งค่าเครื่อง > การแจ้งเตือน > ประกันรถ', false); return; }
  if (Notification.permission !== 'granted') {
    if (!ask) { banner('เปิดการแจ้งเตือนเพื่อให้แอปเด้งเตือนก่อนประกันหมด', true); return; }
    if (await Notification.requestPermission() !== 'granted') { banner('ยังไม่ได้อนุญาตการแจ้งเตือน', true); return; }
  }
  try {
    const messaging = firebase.messaging();
    const token = await messaging.getToken({ vapidKey: self.VAPID_KEY, serviceWorkerRegistration: swReg });
    if (!token) throw new Error('ไม่ได้รับ token');
    await db.ref('users/' + user.uid + '/tokens/' + token).set({ ua: navigator.userAgent.slice(0, 120), at: Date.now() });
    banner('', false);
    if (ask) toast('เปิดแจ้งเตือนแล้ว ✓');
    messaging.onMessage(p => { const n = p.notification || p.data || {}; toast(n.body || n.title || 'มีแจ้งเตือนใหม่'); });
  } catch (e) { banner('ลงทะเบียนแจ้งเตือนไม่สำเร็จ: ' + e.message, true); }
}
$('#ntfBtn').onclick = () => initPush(true);
$('#reNtf').onclick = () => { $('#menu').close(); initPush(true); };
$('#testNtf').onclick = async () => {
  if (!swReg || Notification.permission !== 'granted') { toast('ยังไม่ได้เปิดการแจ้งเตือน'); return; }
  const due = data.filter(r => lvl(r) < 4).sort((a, b) => days(a) - days(b))[0];
  swReg.showNotification('ทดสอบ · ประกันรถ', { body: due ? `${due.type} ${due.plate} ${days(due) < 0 ? 'หมดแล้ว' : 'เหลือ ' + days(due) + ' วัน'}` : 'การแจ้งเตือนใช้งานได้ ✓', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
};

// ---------- เมนู / CSV ----------
$('#menuBtn').onclick = () => $('#menu').showModal();
$('#menuClose').onclick = () => $('#menu').close();
$('#logout').onclick = () => { $('#menu').close(); confirmBox('ออกจากระบบ?', () => auth.signOut()); };
const COLS = ['plate', 'prov', 'car', 'owner', 'type', 'insurer', 'no', 'start', 'end', 'premium', 'note'];
const HEAD = ['ทะเบียน', 'จังหวัด', 'ยี่ห้อรุ่น', 'ผู้เอาประกัน', 'ประเภท', 'บริษัทประกัน', 'เลขกรมธรรม์', 'วันเริ่ม(YYYY-MM-DD)', 'วันหมด(YYYY-MM-DD)', 'เบี้ย', 'หมายเหตุ'];
const cell = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
$('#csvOut').onclick = async () => {
  const txt = '﻿' + [HEAD.join(','), ...data.map(r => COLS.map(c => cell(r[c])).join(','))].join('\n');
  const file = new File([txt], 'กรมธรรม์รถยนต์.csv', { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
function parseCSV(t) { const out = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = ''; } else f += c; } if (f || row.length) { row.push(f); out.push(row); } return out; }
const normD = s => { s = (s || '').trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) { let y = +m[1]; if (y > 2400) y -= 543; return y + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'); } m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) { let y = +m[3]; if (y > 2400) y -= 543; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); } return ''; };
$('#csvIn').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return; $('#menu').close();
  const rows = parseCSV((await f.text()).replace(/^﻿/, '')).filter(r => r.some(x => x.trim())); rows.shift();
  const upd = {}; let n = 0;
  rows.forEach(r => { const o = {}; COLS.forEach((c, j) => o[c] = (r[j] || '').trim()); o.start = normD(o.start); o.end = normD(o.end); o.premium = o.premium ? Number(o.premium.replace(/,/g, '')) : ''; o.updated = Date.now(); if (o.plate && o.end) { upd[ref.push().key] = o; n++; } });
  e.target.value = '';
  try { await ref.update(upd); toast('นำเข้า ' + n + ' รายการ'); } catch (err) { toast('นำเข้าไม่สำเร็จ: ' + err.message); }
});
})();
