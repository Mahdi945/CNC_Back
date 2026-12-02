// Creates or changes the admin login of the dashboard.
// Usage: npm run setup-admin -- <email> <password>
// It writes ADMIN_EMAIL, ADMIN_PASSWORD_HASH and (once) JWT_SECRET into .env.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const [email, password] = process.argv.slice(2);
if (!email || !password) {
    console.error('Usage: npm run setup-admin -- <email> <password>');
    process.exit(1);
}
if (password.length < 10) {
    console.error('Choose a password of at least 10 characters.');
    process.exit(1);
}

const envPath = path.join(__dirname, '..', '.env');
let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

function set(key, value) {
    const line = `${key}=${value}`;
    const rx = new RegExp(`^${key}=.*$`, 'm');
    content = rx.test(content) ? content.replace(rx, () => line) : `${content.replace(/\s*$/, '')}\n${line}\n`;
}

set('ADMIN_EMAIL', email.toLowerCase());
// Quoted so the '$' characters of the bcrypt hash are kept as they are
set('ADMIN_PASSWORD_HASH', `'${bcrypt.hashSync(password, 12)}'`);
if (!/^JWT_SECRET=.+$/m.test(content)) set('JWT_SECRET', crypto.randomBytes(48).toString('hex'));

fs.writeFileSync(envPath, content);
console.log(`Admin login saved in .env for ${email}. Restart the backend to use it.`);
