import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const examples = ['wayfarer', 'ledger'];

function run(cmd, cwd) {
  console.log(`\n> [${path.relative(root, cwd) || '.'}] ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, CI: 'true' } });
}

// 1. Build the local agentic-browser-bridge package
const bridgeDir = path.join(root, 'packages', 'agentic-browser-bridge');
if (!fs.existsSync(path.join(bridgeDir, 'node_modules'))) {
  run('npm install', bridgeDir);
}
run('npm run build', bridgeDir);

// 2. Setup each example monorepo
for (const name of examples) {
  const exampleDir = path.join(root, 'examples', name);
  const apiDir = path.join(exampleDir, 'apps', 'api');
  const envFile = path.join(apiDir, '.env');
  const envExample = path.join(apiDir, '.env.example');

  if (!fs.existsSync(envFile) && fs.existsSync(envExample)) {
    fs.copyFileSync(envExample, envFile);
    console.log(`Created ${path.relative(root, envFile)} from .env.example`);
  }

  run('pnpm install --no-frozen-lockfile', exampleDir);
  run('pnpm db:generate', exampleDir);
  run('pnpm --filter @*/api exec prisma migrate deploy', exampleDir);
}

console.log('\nExamples setup complete! Run "npm run dev:examples" to start Wayfarer and Ledger.');
