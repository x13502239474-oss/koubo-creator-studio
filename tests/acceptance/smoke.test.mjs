import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');

test('production dist/index.html exists and uses subpath-safe asset URLs', () => {
  const indexPath = path.join(distDir, 'index.html');
  assert.ok(fs.existsSync(indexPath), 'Expected dist/index.html to exist after build');

  const html = fs.readFileSync(indexPath, 'utf8');
  assert.match(html, /<html/i, 'Entry HTML must contain <html> tag');
  assert.match(html, /<title>[^<]+<\/title>/i, 'Entry HTML must have a non-empty <title>');
  // Ensure no broken root-absolute /assets/ links when built with subpath VITE_BASE
  assert.doesNotMatch(
    html,
    /(?:src|href)="\/assets\//,
    'Built HTML must not reference root-absolute /assets/ paths that 404 on GitHub Pages subpaths'
  );
  // Ensure no Windows Git Bash MSYS path expansion leaked into asset URLs
  assert.doesNotMatch(
    html,
    /Program Files|\/[A-Za-z]:\//,
    'Built HTML must not contain expanded Windows/MSYS filesystem paths'
  );
  // Ensure main JS bundle referenced by HTML actually exists in dist/assets
  const jsMatch = html.match(/src="[^"]*\/assets\/([^"]+\.js)"/);
  assert.ok(jsMatch, 'Built HTML must reference a bundled JS asset in assets/');
  assert.ok(
    fs.existsSync(path.join(distDir, 'assets', jsMatch[1])),
    `Expected built JS bundle to exist: dist/assets/${jsMatch[1]}`
  );
});

test('PWA manifest.webmanifest, service worker sw.js, and icon PNGs exist and are valid', () => {
  const manifestPath = path.join(distDir, 'manifest.webmanifest');
  const swPath = path.join(distDir, 'sw.js');

  assert.ok(fs.existsSync(manifestPath), 'Expected dist/manifest.webmanifest to exist');
  assert.ok(fs.existsSync(swPath), 'Expected dist/sw.js to exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(manifest.name && manifest.short_name, 'Manifest must define name and short_name');
  assert.equal(manifest.display, 'standalone', 'Manifest display should be standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'Manifest must list icons');

  for (const icon of manifest.icons) {
    const cleanRel = String(icon.src).replace(/^\.\//, '');
    const iconFile = path.join(distDir, cleanRel);
    assert.ok(fs.existsSync(iconFile), `Expected PWA icon file to exist: ${cleanRel}`);
    assert.ok(fs.statSync(iconFile).size > 200, `Expected PWA icon file to be non-empty: ${cleanRel}`);
  }

  const appleIcon = path.join(distDir, 'icons', 'apple-touch-icon.png');
  assert.ok(fs.existsSync(appleIcon), 'Expected dist/icons/apple-touch-icon.png to exist');
});
