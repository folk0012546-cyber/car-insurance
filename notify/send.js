// ส่งแจ้งเตือนประกันรถทุกวัน (รันโดย GitHub Actions)
// เตือนเมื่อเหลือ ≤30, ≤15, ≤3 วัน และวันหมด/หมดแล้ว — ช่วงละ 1 ครั้งต่อกรมธรรม์ต่องวด
const admin = require('firebase-admin');

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: process.env.FIREBASE_DB_URL });
const db = admin.database();
const APP_URL = process.env.APP_URL || '';
const TEST = process.env.TEST_MODE === 'true';

const bkkToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const thDate = s => new Date(s + 'T00:00:00Z').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const bucket = n => n < 0 ? 'exp' : n === 0 ? '0' : n <= 3 ? '3' : n <= 15 ? '15' : n <= 30 ? '30' : null;

(async () => {
  const today = bkkToday();
  const users = (await db.ref('users').get()).val() || {};
  let sentTotal = 0;
  for (const [uid, u] of Object.entries(users)) {
    const tokens = Object.keys(u.tokens || {});
    if (!tokens.length) continue;
    const sent = u.sent || {};
    const msgs = [], marks = {};
    if (TEST) msgs.push({ title: 'ทดสอบ · ประกันรถ', body: 'ระบบแจ้งเตือนรายวันทำงานแล้ว ✓', tag: 'test' });
    for (const [id, p] of Object.entries(u.policies || {})) {
      if (!p.end) continue;
      const n = dayDiff(p.end, today), b = bucket(n);
      if (!b) continue;
      const key = (id + '_' + p.end + '_' + b).replace(/[.#$\[\]\/]/g, '_');
      if (sent[key]) continue;
      const when = n < 0 ? `หมดอายุแล้ว ${-n} วัน` : n === 0 ? 'หมดอายุวันนี้' : `จะหมดในอีก ${n} วัน`;
      msgs.push({ title: `${p.type} ${p.plate} ${when}`, body: `${p.car || ''}${p.owner ? ' · ' + p.owner : ''}\n${p.insurer || ''} · หมด ${thDate(p.end)}`.trim(), tag: id });
      marks[key] = today;
    }
    if (!msgs.length) continue;
    // ถ้าวันเดียวมีหลายรายการ รวมเป็นข้อความสรุป 1 ข้อความ + รายละเอียดสูงสุด 4 ข้อความ
    const out = msgs.length > 5 ? [{ title: `มีกรมธรรม์ใกล้หมด ${msgs.length} รายการ`, body: msgs.map(m => m.title).slice(0, 8).join('\n'), tag: 'summary' }] : msgs;
    const bad = new Set();
    for (const m of out) {
      const res = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: m.title, body: m.body },
        webpush: { notification: { icon: APP_URL ? APP_URL.replace(/\/?$/, '/') + 'icons/icon-192.png' : undefined, tag: m.tag, renotify: true }, fcmOptions: APP_URL ? { link: APP_URL } : undefined },
      });
      res.responses.forEach((r, i) => {
        if (r.success) sentTotal++;
        else if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'].includes(r.error?.code)) bad.add(tokens[i]);
        else console.log('ส่งไม่สำเร็จ', uid, r.error?.code, r.error?.message);
      });
    }
    const upd = {};
    for (const k in marks) upd['sent/' + k] = marks[k];
    for (const t of bad) upd['tokens/' + t] = null;
    await db.ref('users/' + uid).update(upd);
    console.log(uid.slice(0, 6), 'ข้อความ', out.length, 'เครื่อง', tokens.length, 'token เสีย', bad.size);
  }
  console.log('เสร็จ — ส่งสำเร็จ', sentTotal, 'ครั้ง วันที่', today);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
