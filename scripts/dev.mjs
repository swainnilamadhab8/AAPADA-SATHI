import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../server/env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function readPreferredPort() {
  if (process.env.PORT && Number(process.env.PORT) > 0) {
    return Number(process.env.PORT);
  }
  const apiBaseUrl = process.env.VITE_API_BASE_URL?.trim();
  if (apiBaseUrl) {
    try {
      const parsed = new URL(apiBaseUrl);
      if (parsed.port && Number(parsed.port) > 0) return Number(parsed.port);
    } catch {
      // Use the default API port if the optional URL is invalid.
    }
  }
  return 4000;
}

async function checkProjectApiHealth(port, timeoutMs = 1500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(
      data &&
        data.ok === true &&
        (data.service === 'odisha-disaster-connect-api' || typeof data.aiMode === 'string')
    );
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, '127.0.0.1');
  });
}

async function findAvailablePort(startPort) {
  for (let port = startPort; port < startPort + 20; port += 1) {
    if (await isPortFree(port)) return port;
  }
  throw new Error(`No free port found between ${startPort} and ${startPort + 19}.`);
}

async function waitForApiReady(port, apiProc) {
  for (let i = 0; i < 40; i += 1) {
    if (apiProc.exitCode !== null) {
      throw new Error(`Backend API exited early with code ${apiProc.exitCode}.`);
    }
    if (await checkProjectApiHealth(port, 1000)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Backend API did not become healthy on http://127.0.0.1:${port}.`);
}

async function main() {
  const preferredPort = readPreferredPort();
  let apiPort = preferredPort;
  let apiProc = null;

  const alreadyRunning = await checkProjectApiHealth(preferredPort);
  if (alreadyRunning) {
    console.log(
      `[dev] Reusing running Odisha Disaster Connect API at http://127.0.0.1:${preferredPort}`
    );
  } else {
    apiPort = await findAvailablePort(preferredPort);
    if (apiPort !== preferredPort) {
      console.log(
        `[dev] Port ${preferredPort} is occupied by another process; starting API on http://127.0.0.1:${apiPort}`
      );
    } else {
      console.log(`[dev] Starting Odisha Disaster Connect API on http://127.0.0.1:${apiPort}`);
    }

    apiProc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.mjs')], {
      cwd: rootDir,
      env: { ...process.env, PORT: String(apiPort) },
      stdio: 'inherit',
    });

    await waitForApiReady(apiPort, apiProc);
  }

  const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const viteProc = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], {
    cwd: rootDir,
    env: {
      ...process.env,
      ODC_API_PORT: String(apiPort),
      VITE_API_BASE_URL: `http://127.0.0.1:${apiPort}`,
    },
    stdio: 'inherit',
  });

  const cleanup = () => {
    if (viteProc.exitCode === null) viteProc.kill();
    if (apiProc && apiProc.exitCode === null) apiProc.kill();
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  viteProc.on('exit', (code) => {
    if (apiProc && apiProc.exitCode === null) apiProc.kill();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[dev] Startup failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
