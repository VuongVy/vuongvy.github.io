import express from 'express';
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

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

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

  const lines =
    formType === 'partner'
      ? [
          '🤝 <b>ĐĂNG KÝ HỢP TÁC MỚI — REXON</b>',
          '',
          `👤 <b>Họ tên:</b> ${escapeHtml(name)}`,
          `🏢 <b>Công ty:</b> ${escapeHtml(company)}`,
          `🧩 <b>Nhóm đối tác:</b> ${escapeHtml(type || 'Chưa chọn')}`,
          `📞 <b>SĐT:</b> ${escapeHtml(phone)}`,
          `📧 <b>Email:</b> ${escapeHtml(email || 'Không có')}`,
          `💬 <b>Nội dung:</b> ${escapeHtml(message || 'Không có')}`,
          `🌐 <b>Nguồn:</b> ${escapeHtml(pageUrl || 'https://rexon-tech.com/#hop-tac')}`,
          `🕒 <b>Thời gian:</b> ${escapeHtml(now)}`,
        ]
      : [
          '🔔 <b>ĐĂNG KÝ DEMO MỚI — REXON</b>',
          '',
          `👤 <b>Họ tên:</b> ${escapeHtml(name)}`,
          `🏢 <b>Công ty / Dự án:</b> ${escapeHtml(company)}`,
          `📞 <b>SĐT:</b> ${escapeHtml(phone)}`,
          `📧 <b>Email:</b> ${escapeHtml(email || 'Không có')}`,
          `🏗 <b>Loại hình dự án:</b> ${escapeHtml(type || 'Chưa chọn')}`,
          `✨ <b>Quan tâm:</b> ${escapeHtml(solution || 'Chưa chọn')}`,
          `🌐 <b>Nguồn:</b> ${escapeHtml(pageUrl || 'https://rexon-tech.com/#demo')}`,
          `🕒 <b>Thời gian:</b> ${escapeHtml(now)}`,
        ];

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: lines.join('\n'),
        parse_mode: 'HTML',
      }),
    });
    const tgData = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !tgData.ok) {
      console.error('Telegram API error:', tgData);
      return res
        .status(502)
        .json({ ok: false, error: tgData.description || 'Không gửi được thông báo Telegram.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Telegram send failed:', err);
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
