import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '../../backend');

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(600);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function main() {
  if (await isPortOpen(5000)) {
    console.log('[backend] FastAPI already running on http://127.0.0.1:5000');
    return;
  }

  console.log('[backend] Starting FastAPI (backend/main.py) on http://127.0.0.1:5000 ...');
  const child = spawn('python', ['main.py'], {
    cwd: backendDir,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  for (let i = 0; i < 40; i += 1) {
    await new Promise((r) => setTimeout(r, 250));
    if (await isPortOpen(5000)) {
      console.log('[backend] FastAPI is ready on http://127.0.0.1:5000');
      return;
    }
  }

  console.warn('[backend] Warning: FastAPI did not respond on port 5000 in time.');
}

main();
