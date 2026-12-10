import { existsSync } from 'fs';
import { execSync, spawn } from 'child_process';
import { platform } from 'os';

const isWin = platform() === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

if (!existsSync('node_modules')) {
  console.log('Installing dependencies for Chronicles of Aethervale...');
  execSync(`${npmCmd} install --legacy-peer-deps`, { stdio: 'inherit' });
}

console.log('Starting Chronicles of Aethervale on http://localhost:3000 ...');
const devProc = spawn(npmCmd, ['run', 'dev'], { stdio: 'inherit', shell: isWin });

setTimeout(() => {
  const url = 'http://localhost:3000';
  try {
    if (isWin) {
      execSync(`cmd /c start "" "${url}"`, { stdio: 'ignore' });
    } else if (platform() === 'darwin') {
      execSync(`open "${url}"`, { stdio: 'ignore' });
    } else {
      execSync(`xdg-open "${url}"`, { stdio: 'ignore' });
    }
  } catch {
    console.log(`Open ${url} in your browser to play.`);
  }
}, 2000);

devProc.on('exit', (code) => {
  process.exit(code ?? 0);
});
