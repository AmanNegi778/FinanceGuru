import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const children = [
  spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    stdio: 'inherit',
    env: process.env,
  }),
  spawn(process.execPath, [fileURLToPath(new URL('./node_modules/vite/bin/vite.js', import.meta.url))], {
    stdio: 'inherit',
    env: process.env,
  }),
];

let stopping = false;
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exitCode = code;
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('Could not start app process:', error.message);
    stopAll(1);
  });
  child.on('exit', (code) => stopAll(code || 0));
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
