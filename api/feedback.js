const nodemailer = require('nodemailer');

// All addresses and credentials stay on the server; this endpoint never accepts a recipient from the caller.
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const { message, email = '', website = '', privacyAcknowledged, emailConsent } = req.body || {};
  if (website) return res.status(200).json({ ok: true });
  if (privacyAcknowledged !== true) return res.status(400).json({ error: 'privacy' });
  if (typeof message !== 'string' || typeof email !== 'string' || message.trim().length < 5 || message.length > 3000 || email.length > 254 || /[\r\n]/.test(email) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ error: 'invalid' });
  if (email.trim() && emailConsent !== true) return res.status(400).json({ error: 'email_consent' });
  const { FEEDBACK_MAIL_USER: user, FEEDBACK_MAIL_PASSWORD: pass, FEEDBACK_MAIL_TO: to } = process.env;
  if (!user || !pass || !to) return res.status(503).json({ error: 'unavailable' });
  try {
    const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass }, connectionTimeout: 7000, socketTimeout: 7000 });
    await transport.sendMail({ from: user, to, subject: 'Web sitesi: Görüş ve öneri', text: `Mesaj:\n${message.trim()}\n\nİletişim adresi: ${email || 'Belirtilmedi'}${email ? '\n\nE-posta iletişim rızası: işaretlendi (metin sürümü: 2)' : ''}` });
    return res.status(200).json({ ok: true });
  } catch {
    console.error('Feedback delivery failed');
    return res.status(503).json({ error: 'unavailable' });
  }
};
