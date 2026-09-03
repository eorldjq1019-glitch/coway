const fs = require('fs');
const path = require('path');

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '__manus__') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// dist/public/* -> dist/ 미러링 유지 (dist/server는 절대 건드리지 않음)
// 1. Check if running inside subproject
const localPublic = path.resolve('dist', 'public');
const localDist = path.resolve('dist');
if (fs.existsSync(localPublic)) {
  copyDir(localPublic, localDist);
  if (fs.existsSync(path.join(localDist, '__manus__'))) {
    fs.rmSync(path.join(localDist, '__manus__'), { recursive: true, force: true });
  }
  console.log('[copy-dist] Mirrored local dist/public to local dist');
}

// 2. Check if running from root
const partnerDistPublic = path.resolve('partners-recruiting', 'dist', 'public');
if (fs.existsSync(partnerDistPublic)) {
  copyDir(partnerDistPublic, path.resolve('dist', 'public'));
  copyDir(partnerDistPublic, path.resolve('dist'));
  console.log('[copy-dist] Copied partner dist/public to root dist');
}