// Cross-platform Gradle runner: `node scripts/android/gradle.mjs assembleDebug`.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const androidDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'android');
const win = process.platform === 'win32';
// The project path may contain spaces ("H:\15 Assayla"): quote it for cmd.exe.
const command = win ? `"${join(androidDir, 'gradlew.bat')}"` : './gradlew';
const result = spawnSync(command, process.argv.slice(2), {
  cwd: androidDir,
  stdio: 'inherit',
  shell: win,
});
process.exit(result.status ?? 1);
