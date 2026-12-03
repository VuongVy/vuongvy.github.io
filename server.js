import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const PORT = process.env.PORT || 3000;

// Legacy multi-page redirects
app.get('/solutions.html', (req, res) => res.redirect(301, '/#giai-phap'));
app.get('/features.html', (req, res) => res.redirect(301, '/#tinh-nang'));
app.get('/partners.html', (req, res) => res.redirect(301, '/#doi-tac'));
app.get('/about.html', (req, res) => res.redirect(301, '/#ve-rexon'));

// Serve built app from dist/
app.use((req, res, next) => {
  if (req.path === '/cmo-report-dec2026.html') {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});
app.use('/media', express.static(path.join(__dirname, 'dist', 'media'), { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'dist')));

// Telegram form handler
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const TELEGRAM_BOT_TOKEN =
  process.env.TELEGRAM_BOT_TOKEN ||
  process.env.VITE_TELEGRAM_TOKEN ||
  '8720241884:AAGRHB2vIeoCmAnolFOwBmbQH6igZ5jMVuo';
const TELEGRAM_CHAT_ID =
  process.env.TELEGRAM_CHAT_ID ||
  process.env.VITE_TELEGRAM_CHAT_ID ||
  '1420783300';

const ZALO_BOT_TOKEN =
  process.env.ZALO_BOT_TOKEN ||
  '818355175262600680:aLymKeVvwmLIKGgEUQjZhDmHqPfdJGxlSTkJhqYFAnaJGuoaUKvsROUYKDQfvNzx';
const ZALO_WEBHOOK_SECRET = process.env.ZALO_WEBHOOK_SECRET || 'rexon_zalo_wh_2026';
const ZALO_CHATS_FILE = path.join(__dirname, 'zalo-chats.json');

const zaloChatIds = new Set(
  String(process.env.ZALO_CHAT_IDS || '28e820cd3c86d5d88c97,82162504f2471b194256')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

try {
  if (fs.existsSync(ZALO_CHATS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(ZALO_CHATS_FILE, 'utf8'));
    if (Array.isArray(saved)) {
      saved.forEach((id) => {
        const clean = String(id || '').trim();
        if (clean) zaloChatIds.add(clean);
      });
    }
  }
} catch (err) {
  console.error('Failed to load zalo-chats.json:', err);
}

function saveZaloChats() {
  try {
    fs.writeFileSync(ZALO_CHATS_FILE, JSON.stringify([...zaloChatIds], null, 2));
  } catch (err) {
    console.error('Failed to save zalo-chats.json:', err);
  }
}

async function sendZaloMessage(chatId, text) {
  const res = await fetch(`https://bot-api.zaloplatforms.com/bot${ZALO_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: String(chatId), text }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: Boolean(res.ok && data.ok), data };
}

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

app.post('/api/zalo-webhook', (req, res) => {
  if (ZALO_WEBHOOK_SECRET && req.headers['x-bot-api-secret-token'] !== ZALO_WEBHOOK_SECRET) {
    return res.status(403).json({ ok: false });
  }
  res.status(200).json({ ok: true });

  const body = req.body || {};
  const chatId =
    body?.message?.chat?.id ||
    body?.result?.message?.chat?.id ||
    body?.chat?.id ||
    body?.sender?.id;
  if (!chatId) return;

  const idStr = String(chatId).trim();
  const text = String(body?.message?.text || body?.result?.message?.text || '').trim();

  (async () => {
    try {
      if (/^\/(stop|huy)\b/i.test(text)) {
        zaloChatIds.delete(idStr);
        saveZaloChats();
        await sendZaloMessage(
          idStr,
          '🔕 Đã tắt nhận thông báo form REXON cho đoạn chat này.\nNhắn /start bất cứ lúc nào để bật lại.'
        );
      } else {
        zaloChatIds.add(idStr);
        saveZaloChats();
        await sendZaloMessage(
          idStr,
          `✅ Đã kết nối Bot REXON!\n📌 Chat ID: ${idStr}\nTừ giờ mọi yêu cầu Đặt lịch demo & Đăng ký đối tác trên rexon-tech.com sẽ tự động báo về đây.\n(Nhắn /stop nếu muốn tắt thông báo)`
        );
      }
    } catch (err) {
      console.error('Zalo webhook reply failed:', err);
    }
  })();
});

app.get('/api/zalo-status', (req, res) => {
  if (req.query.secret !== ZALO_WEBHOOK_SECRET) {
    return res.status(403).json({ ok: false });
  }
  return res.json({ ok: true, count: zaloChatIds.size, chatIds: [...zaloChatIds] });
});

app.get('/api/tiktok-callback', (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  const code = escapeHtml(req.query.code || '');
  const err = escapeHtml(req.query.error_description || req.query.error || '');
  const localUrl = `http://127.0.0.1:8765/callback${qs}`;
  res.status(200).type('html').send(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>REXON TikTok OAuth</title></head><body style="font-family:system-ui,sans-serif;background:#0a0e14;color:#f2f5fa;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px"><div style="max-width:520px;background:#121826;border:1px solid #243049;border-radius:16px;padding:24px"><h2 style="margin:0 0 10px">${err ? 'Lỗi ủy quyền TikTok' : 'Đang hoàn tất kết nối TikTok…'}</h2><p style="color:#9aa6bc;margin:0 0 12px">${err ? err : 'Trình duyệt đang tự chuyển mã xác thực về công cụ REXON trên máy cục bộ.'}</p>${code ? `<pre style="background:#080d18;padding:10px;border-radius:8px;overflow:auto;font-size:12px">${code}</pre>` : ''}</div>${qs ? `<script>setTimeout(function(){window.location.replace(${JSON.stringify(localUrl)});},150);</script>` : ''}</body></html>`);
});

app.post('/api/contact', async (req, res) => {
  const body = req.body || {};
  const formType = String(body.formType || 'demo').trim();
  const name = String(body.name || '').trim();
  const company = String(body.company || '').trim();
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '').trim();
  const type = String(body.type || '').trim();
  const solution = String(body.solution || '').trim();
  const message = String(body.message || '').trim();
  const pageUrl = String(body.pageUrl || '').trim();

  if (!name || !company || !phone) {
    return res.status(400).json({ ok: false, error: 'Thiếu thông tin bắt buộc.' });
  }

  const now = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date());

  const title =
    formType === 'partner'
      ? '🤝 ĐĂNG KÝ HỢP TÁC MỚI — REXON'
      : '🔔 ĐĂNG KÝ DEMO MỚI — REXON';

  const fields =
    formType === 'partner'
      ? [
          ['👤 Họ tên:', name],
          ['🏢 Công ty:', company],
          ['🧩 Nhóm đối tác:', type || 'Chưa chọn'],
          ['📞 SĐT:', phone],
          ['📧 Email:', email || 'Không có'],
          ['💬 Nội dung:', message || 'Không có'],
          ['🌐 Nguồn:', pageUrl || 'https://rexon-tech.com/#hop-tac'],
          ['🕒 Thời gian:', now],
        ]
      : [
          ['👤 Họ tên:', name],
          ['🏢 Công ty / Dự án:', company],
          ['📞 SĐT:', phone],
          ['📧 Email:', email || 'Không có'],
          ['🏗 Loại hình dự án:', type || 'Chưa chọn'],
          ['✨ Quan tâm:', solution || 'Chưa chọn'],
          ['🌐 Nguồn:', pageUrl || 'https://rexon-tech.com/#demo'],
          ['🕒 Thời gian:', now],
        ];

  const tgText = [
    `<b>${escapeHtml(title)}</b>`,
    '',
    ...fields.map(([k, v]) => `<b>${escapeHtml(k)}</b> ${escapeHtml(v)}`),
  ].join('\n');

  const zaloText = [title, '', ...fields.map(([k, v]) => `${k} ${v}`)].join('\n');

  try {
    const tgPromise = fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: tgText,
        parse_mode: 'HTML',
      }),
    }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      return { ok: Boolean(r.ok && data.ok), data };
    });

    const zaloPromises = [...zaloChatIds].map((id) => sendZaloMessage(id, zaloText));
    const [tgOutcome, ...zaloOutcomes] = await Promise.allSettled([tgPromise, ...zaloPromises]);

    const tgOk = tgOutcome.status === 'fulfilled' && tgOutcome.value.ok;
    const zaloOkCount = zaloOutcomes.filter(
      (o) => o.status === 'fulfilled' && o.value.ok
    ).length;

    if (!tgOk) {
      console.error('Telegram API error:', tgOutcome);
    }
    if (tgOk || zaloOkCount > 0) {
      return res.json({ ok: true, telegram: tgOk, zalo: zaloOkCount });
    }
    return res.status(502).json({ ok: false, error: 'Không gửi được thông báo Telegram/Zalo.' });
  } catch (err) {
    console.error('Notification send failed:', err);
    return res.status(500).json({ ok: false, error: 'Lỗi kết nối máy chủ thông báo.' });
  }
});

// SPA fallback — serve index.html for all non-file routes
app.get('{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`REXON server running on port ${PORT}`);
});

server.on('error', (err) => {
  console.error('Server error:', err);
});
