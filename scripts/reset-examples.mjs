import { execSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const examples = ['wayfarer', 'ledger'];

function run(cmd, cwd) {
  console.log(`\n> [${path.relative(root, cwd) || '.'}] ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, CI: 'true' } });
}

for (const name of examples) {
  const apiDir = path.join(root, 'examples', name, 'apps', 'api');
  run('pnpm exec prisma migrate reset --force', apiDir);
}

console.log('\nExamples reset complete! Start them again with "npm run dev:examples".');
