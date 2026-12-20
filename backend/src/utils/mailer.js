// Sends e-mail through Gmail SMTP (or any SMTP server) using Nodemailer.
const nodemailer = require('nodemailer');

let transporter;
function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      // Google shows app passwords as 4 groups separated by spaces; they must be sent without spaces.
      auth: {
        user: (process.env.SMTP_USER || '').trim(),
        pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
      },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  // Optional development switch: print e-mails to the console instead of sending.
  if (process.env.DEV_LOG_EMAILS === 'true') {
    console.log(`\n[DEV_LOG_EMAILS] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP is not configured (set SMTP_USER and SMTP_PASS in .env)');
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || `CarShop <${process.env.SMTP_USER}>`,
    to, subject, html, text,
  });
}

module.exports = { sendMail };
