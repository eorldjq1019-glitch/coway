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

// Mirror customer-home/dist to root dist
const rootDir = path.resolve(__dirname, '..');
const customerDist = path.join(rootDir, 'customer-home', 'dist');
const customerDistPublic = path.join(customerDist, 'public');
const targetRootDist = path.join(rootDir, 'dist');

if (fs.existsSync(customerDistPublic)) {
  copyDir(customerDistPublic, targetRootDist);
  console.log('[mirror-root-dist] Mirrored customer-home/dist/public to root dist');
} else if (fs.existsSync(customerDist)) {
  copyDir(customerDist, targetRootDist);
  console.log('[mirror-root-dist] Mirrored customer-home/dist to root dist');
} else {
  console.warn('[mirror-root-dist] customer-home/dist not found!');
}
