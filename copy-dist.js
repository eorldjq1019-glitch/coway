const fs = require('fs');
const path = require('path');

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

const partnerDistPublic = path.resolve('코웨이 파트너스 리크루팅', 'dist', 'public');
if (fs.existsSync(partnerDistPublic)) {
  copyDir(partnerDistPublic, path.resolve('dist', 'public'));
  copyDir(partnerDistPublic, path.resolve('dist'));
  console.log('[copy-dist] Successfully copied partner build output to root dist and dist/public');
} else {
  console.error('[copy-dist] partner dist/public not found');
}