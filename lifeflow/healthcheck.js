import { existsSync } from 'node:fs';
import { get as http } from 'node:http';
import { get as https } from 'node:https';

const ingress = existsSync('/data/options.json');
const tls = !ingress && process.env.LIFEFLOW_SSL === 'true';
const port = ingress ? process.env.LIFEFLOW_INGRESS_PORT || 8099 : process.env.LIFEFLOW_PORT || 8100;
const prefix = !ingress && process.env.LIFEFLOW_PUBLIC_URL
  ? new URL(process.env.LIFEFLOW_PUBLIC_URL).pathname.replace(/\/$/, '') : '';
const get = tls ? https : http;
const req = get({hostname: '127.0.0.1', port, path: prefix + '/health', timeout: 3500,
  // This is a loopback liveness probe, independent of the public certificate hostname.
  ...(tls && {rejectUnauthorized: false})}, res => {
  res.resume();
  if (res.statusCode !== 200) process.exitCode = 1;
});
req.on('timeout', () => req.destroy());
req.on('error', () => { process.exitCode = 1; });
