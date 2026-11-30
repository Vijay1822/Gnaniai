const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const feNodeModules = path.join(__dirname, 'node_modules');
const pluginPath = path.join(feNodeModules, '@vitejs', 'plugin-react');
const rootPluginPath = path.join(__dirname, '..', 'node_modules', '@vitejs', 'plugin-react');

if (!fs.existsSync(pluginPath)) {
  console.log('[ensure-deps] @vitejs/plugin-react missing in frontend/node_modules. Checking root...');
  if (fs.existsSync(rootPluginPath)) {
    console.log('[ensure-deps] Found in root node_modules. Copying to frontend/node_modules...');
    const targetDir = path.join(feNodeModules, '@vitejs');
    fs.mkdirSync(targetDir, { recursive: true });
    try {
      fs.cpSync(rootPluginPath, pluginPath, { recursive: true });
    } catch (err) {
      console.warn('[ensure-deps] Copy failed:', err.message);
    }
  }
}

if (!fs.existsSync(pluginPath)) {
  console.log('[ensure-deps] Installing missing build dependencies directly in frontend...');
  try {
    execSync('npm install @vitejs/plugin-react@^6.3.0 vite@^8.4.0 @tailwindcss/vite@^4.3.5 --include=dev --no-audit --no-fund', {
      cwd: __dirname,
      stdio: 'inherit'
    });
  } catch (err) {
    console.warn('[ensure-deps] Direct npm install warning:', err.message);
  }
}

console.log('[ensure-deps] Dependency check complete. @vitejs/plugin-react present:', fs.existsSync(pluginPath));
