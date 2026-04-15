import mysql from 'mysql2/promise';

function getSslConfig() {
  const host = String(process.env.DB_HOST || '').toLowerCase();
  const isProd = process.env.NODE_ENV === 'production';
  const defaultMode = host === 'localhost' || host === '127.0.0.1' ? 'disabled' : 'required';
  const mode = String(process.env.DB_SSL_MODE || defaultMode).toLowerCase();

  if (mode === 'disabled' || mode === 'off' || mode === 'false') {
    return undefined;
  }

  const envInsecure = String(process.env.DB_SSL_INSECURE || '').toLowerCase() === 'true';
  const ca = process.env.DB_SSL_CA;

  // In development, allow self-signed cert chains unless explicitly disabled.
  const defaultInsecureInDev = !isProd && !ca;
  const insecure = envInsecure || defaultInsecureInDev;

  return {
    rejectUnauthorized: !insecure,
    ...(ca ? { ca } : {})
  };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: getSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export default pool;
