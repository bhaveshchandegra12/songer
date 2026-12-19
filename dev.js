const { spawn } = require('child_process');
const path = require('path');

const openWeb = process.argv.includes('--web') || true;

function startProcess(name, cmd, args, cwd) {
  const child = spawn(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
}

const backend = startProcess(
  'backend',
  'npm',
  ['start'],
  path.join(__dirname, 'backend')
);

const expoArgs = openWeb ? ['expo', 'start', '--web'] : ['expo', 'start'];
const mobile = startProcess(
  'mobile',
  'npx',
  expoArgs,
  path.join(__dirname, 'mobile')
);

function shutdown() {
  backend.kill();
  mobile.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
