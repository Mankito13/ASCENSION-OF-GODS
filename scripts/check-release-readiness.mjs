#!/usr/bin/env node
/**
 * ASCENSION OF GODS — Pre-Release Readiness Auditor (DYLTEC Games)
 *
 * Usage:
 *   npm run release:check              # Verifies code hardening, assets & secret safety (warns on missing prod keys)
 *   npm run release:check -- --strict  # Fails on ANY missing Play Store credential/keystore before final .aab upload
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STRICT = process.argv.includes('--strict');

const results = [];

function record(status, category, message) {
  results.push({ status, category, message });
}

function readText(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  return fs.readFileSync(full, 'utf8');
}

function parseEnvFile(relPath) {
  const txt = readText(relPath);
  if (!txt) return null;
  const map = {};
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (k) map[k] = v;
  }
  return map;
}

function readPngInfo(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 30 || !buf.subarray(0, 8).equals(sig)) {
    return { valid: false, sizeBytes: buf.length };
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf.readUInt8(24);
  const colorType = buf.readUInt8(25); // 2 = RGB (no alpha), 6 = RGBA
  return {
    valid: true,
    width,
    height,
    bitDepth,
    colorType,
    hasAlpha: colorType === 4 || colorType === 6,
    sizeBytes: buf.length,
  };
}

function collectFiles(dirRel, exts) {
  const out = [];
  const start = path.join(ROOT, dirRel);
  if (!fs.existsSync(start)) return out;
  const stack = [start];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (exts.some((e) => entry.name.endsWith(e))) {
        out.push(path.relative(ROOT, full));
      }
    }
  }
  return out;
}

// ============================================================================
// 1. CODE HARDENING & CLEANUP CHECKS
// ============================================================================
const scanFiles = ['index.html', ...collectFiles('src', ['.js']), ...collectFiles('styles', ['.css'])];

const forbiddenPatterns = [
  { label: 'Temporary reset-save button/helper', regex: /\b(btn-title-reset-save|btn-pause-reset-save|resetSaveProgress|_bindResetSaveButton|TEMPORARY TEST BUTTON)\b/ },
  { label: 'Leaked Supabase secret key (sb_secret_)', regex: /sb_secret_[A-Za-z0-9_-]+/ },
];

for (const pat of forbiddenPatterns) {
  const hits = [];
  for (const rel of scanFiles) {
    const txt = readText(rel);
    if (txt && pat.regex.test(txt)) hits.push(rel);
  }
  if (hits.length === 0) {
    record('PASS', 'Hardening', `Zero matches for ${pat.label}`);
  } else {
    record('FAIL', 'Hardening', `${pat.label} found in: ${hits.join(', ')}`);
  }
}

const mainJs = readText('src/main.js') || '';
if (/import\.meta\.env\?\.DEV[\s\S]*?window\.__AOG_GAME__/.test(mainJs)) {
  record('PASS', 'Hardening', 'window.__AOG_GAME__ is restricted to import.meta.env.DEV');
} else {
  record('FAIL', 'Hardening', 'window.__AOG_GAME__ must be restricted to import.meta.env.DEV in src/main.js');
}

const storeJs = readText('src/services/storeService.js') || '';
if (storeJs.includes('platformService.allowDevSimulators()')) {
  record('PASS', 'Hardening', 'storeService blocks free local checkout simulator on production builds');
} else {
  record('FAIL', 'Hardening', 'storeService.js is missing platformService.allowDevSimulators() guard');
}

const adJs = readText('src/services/adService.js') || '';
if (adJs.includes('platformService.allowDevSimulators()')) {
  record('PASS', 'Hardening', 'adService blocks fake 3s dev ad simulator on production builds');
} else {
  record('FAIL', 'Hardening', 'adService.js is missing platformService.allowDevSimulators() guard');
}

// ============================================================================
// 2. ANDROID MANIFEST & GRADLE RELEASE CONFIG
// ============================================================================
const manifest = readText('android/app/src/main/AndroidManifest.xml') || '';
if (manifest.includes('android:usesCleartextTraffic="false"')) {
  record('PASS', 'Android', 'AndroidManifest.xml enforces HTTPS (usesCleartextTraffic="false")');
} else {
  record('FAIL', 'Android', 'AndroidManifest.xml is missing android:usesCleartextTraffic="false"');
}

for (const perm of [
  'com.android.vending.BILLING',
  'com.google.android.gms.permission.AD_ID',
  'android:glEsVersion="0x00030000"',
]) {
  if (manifest.includes(perm)) {
    record('PASS', 'Android', `AndroidManifest.xml declares ${perm}`);
  } else {
    record('FAIL', 'Android', `AndroidManifest.xml is missing ${perm}`);
  }
}

const gradle = readText('android/app/build.gradle') || '';
const versionCodeMatch = gradle.match(/versionCode\s+(\d+)/);
const versionNameMatch = gradle.match(/versionName\s+"([^"]+)"/);
const buildTypesMatch = gradle.match(/buildTypes\s*\{[\s\S]*?release\s*\{([\s\S]*?)\n\s{8}\}/);
if (buildTypesMatch && /debuggable\s+false/.test(buildTypesMatch[1])) {
  record(
    'PASS',
    'Android',
    `build.gradle release buildType sets debuggable false (v${versionNameMatch?.[1] || '?'} · code ${versionCodeMatch?.[1] || '?'})`
  );
} else {
  record('FAIL', 'Android', 'android/app/build.gradle release buildType must explicitly set debuggable false');
}

// ============================================================================
// 3. GOOGLE PLAY STORE STOREFRONT ASSETS
// ============================================================================
const icon512 = readPngInfo('assets/brand/app-icon/playstore-512.png');
if (icon512?.valid && icon512.width === 512 && icon512.height === 512) {
  record('PASS', 'Assets', `playstore-512.png verified (${icon512.width}x${icon512.height} PNG, ${Math.round(icon512.sizeBytes / 1024)} KB)`);
} else {
  record('FAIL', 'Assets', 'assets/brand/app-icon/playstore-512.png missing or not exact 512x512 PNG');
}

const feature1024 = readPngInfo('assets/brand/app-icon/playstore-feature-1024x500.png');
if (feature1024?.valid && feature1024.width === 1024 && feature1024.height === 500 && !feature1024.hasAlpha) {
  record(
    'PASS',
    'Assets',
    `playstore-feature-1024x500.png verified (${feature1024.width}x${feature1024.height} RGB PNG, no alpha, ${Math.round(feature1024.sizeBytes / 1024)} KB)`
  );
} else if (feature1024?.valid && feature1024.hasAlpha) {
  record('FAIL', 'Assets', 'playstore-feature-1024x500.png has an alpha channel (Google Play requires opaque 24-bit RGB PNG/JPEG)');
} else {
  record('FAIL', 'Assets', 'assets/brand/app-icon/playstore-feature-1024x500.png missing or not exact 1024x500 PNG');
}

// ============================================================================
// 4. PRODUCTION ENVIRONMENT & UPLOAD KEYSTORE AUDIT
// ============================================================================
const envLocal = parseEnvFile('.env.local');
const envRaw = readText('.env.local') || '';

if (/sb_secret_[A-Za-z0-9_-]+/.test(envRaw)) {
  record('FAIL', 'Secrets', 'CRITICAL: sb_secret_ key detected in .env.local! Remove it immediately and use ONLY sb_publishable_...');
} else {
  record('PASS', 'Secrets', 'No Supabase secret key (sb_secret_) found in .env.local');
}

if (!envLocal) {
  record('WARN', 'Env', '.env.local not present on this machine (expected in repo/CI; required locally before building release .aab)');
} else {
  if (envLocal.VITE_SUPABASE_URL && envLocal.VITE_SUPABASE_ANON_KEY) {
    record('PASS', 'Env', `Supabase configured (${envLocal.VITE_SUPABASE_URL})`);
  } else {
    record('WARN', 'Env', 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set in .env.local');
  }

  if (String(envLocal.VITE_ALLOW_DEV_SIMULATORS || '').toLowerCase() === 'true') {
    record('WARN', 'Env', 'VITE_ALLOW_DEV_SIMULATORS=true is enabled in .env.local — set to false before Play Store release!');
  } else {
    record('PASS', 'Env', 'VITE_ALLOW_DEV_SIMULATORS is disabled (production safe)');
  }

  const admobApp = envLocal.VITE_ADMOB_APP_ID || '';
  const admobUnit = envLocal.VITE_ADMOB_REWARDED_UNIT_ID || '';
  const admobTesting = String(envLocal.VITE_ADMOB_TESTING || 'true').toLowerCase() !== 'false';
  const isTestAdMob = admobApp.includes('3940256099942544') || admobUnit.includes('3940256099942544');
  if (admobApp && admobUnit && !isTestAdMob && !admobTesting) {
    record('PASS', 'Env', 'Production Google AdMob App ID & Rewarded Unit ID configured (VITE_ADMOB_TESTING=false)');
  } else {
    record('WARN', 'Env', 'Google AdMob still on Test mode or missing production IDs (VITE_ADMOB_APP_ID / VITE_ADMOB_REWARDED_UNIT_ID / VITE_ADMOB_TESTING=false)');
  }

  if (envLocal.VITE_REVENUECAT_ANDROID_KEY && envLocal.VITE_REVENUECAT_ANDROID_KEY.startsWith('goog_')) {
    record('PASS', 'Env', 'RevenueCat Android Public SDK key configured (goog_...)');
  } else {
    record('WARN', 'Env', 'VITE_REVENUECAT_ANDROID_KEY (goog_...) not configured yet — Play Store purchases will remain safely blocked until set');
  }

  const pgId = envLocal.VITE_PLAY_GAMES_APP_ID || '';
  if (pgId && pgId !== '000000000000') {
    record('PASS', 'Env', `Google Play Games Services App ID configured (${pgId})`);
  } else {
    record('WARN', 'Env', 'VITE_PLAY_GAMES_APP_ID not set yet (optional for initial testing; configure in Play Console -> Play Games Services)');
  }
}

const ksProps = parseEnvFile('android/keystore.properties');
if (!ksProps) {
  record('WARN', 'Signing', 'android/keystore.properties not found yet — needed on your build PC to sign the final release .aab');
} else {
  const missing = ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].filter((k) => !ksProps[k]);
  if (missing.length > 0) {
    record('FAIL', 'Signing', `android/keystore.properties is missing fields: ${missing.join(', ')}`);
  } else {
    const ksPath = path.resolve(ROOT, 'android', ksProps.storeFile);
    if (fs.existsSync(ksPath)) {
      record('PASS', 'Signing', `Release upload keystore verified (${ksProps.storeFile})`);
    } else {
      record('FAIL', 'Signing', `Keystore file referenced in android/keystore.properties not found: ${ksProps.storeFile}`);
    }
  }
}

// ============================================================================
// REPORT SUMMARY
// ============================================================================
const icons = { PASS: '✅', WARN: '⚠️ ', FAIL: '❌' };
console.log('\n====================================================================');
console.log(`  ASCENSION OF GODS — Release Readiness Check${STRICT ? ' (STRICT MODE)' : ''}`);
console.log('====================================================================\n');

for (const item of results) {
  console.log(`${icons[item.status]} [${item.category}] ${item.message}`);
}

const failCount = results.filter((r) => r.status === 'FAIL').length;
const warnCount = results.filter((r) => r.status === 'WARN').length;
const passCount = results.filter((r) => r.status === 'PASS').length;

console.log('\n--------------------------------------------------------------------');
console.log(`Summary: ${passCount} PASS · ${warnCount} WARN · ${failCount} FAIL`);
if (STRICT && warnCount > 0) {
  console.log('Strict mode enabled: resolve all WARN items before building the final Play Store .aab.');
}
console.log('--------------------------------------------------------------------\n');

if (failCount > 0 || (STRICT && warnCount > 0)) {
  process.exit(1);
}
