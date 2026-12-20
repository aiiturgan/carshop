// AES-256-GCM encryption for secrets stored in the database (the TOTP secret).
// The key comes from TWOFA_ENC_KEY (or, if not set, is derived from JWT_SECRET) - never hardcoded.
const crypto = require('crypto');

const key = () =>
  crypto.createHash('sha256').update(process.env.TWOFA_ENC_KEY || process.env.JWT_SECRET || '').digest();

exports.encrypt = (plain) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
};

exports.decrypt = (stored) => {
  const [iv, tag, enc] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
};
