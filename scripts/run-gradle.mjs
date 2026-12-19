#!/usr/bin/env node
/**
 * Cross-platform Gradle runner for Windows (cmd/PowerShell/Git Bash/MSYS2), macOS & Linux.
 * Automatically picks `gradlew.bat` on Windows and `./gradlew` on POSIX, and falls back to
 * Android Studio's bundled JBR if JAVA_HOME is not configured on Windows.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ANDROID_DIR = path.resolve(__dirname, '..', 'android');
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('Usage: node scripts/run-gradle.mjs <gradle-task> [args...]');
  process.exit(1);
}

const isWin = process.platform === 'win32';
const gradleCmd = isWin ? path.join(ANDROID_DIR, 'gradlew.bat') : path.join(ANDROID_DIR, 'gradlew');

if (!fs.existsSync(gradleCmd)) {
  console.error(`Gradle wrapper not found at: ${gradleCmd}`);
  process.exit(1);
}

const env = { ...process.env };
if (isWin && !env.JAVA_HOME) {
  const candidates = [
    'C:\\Program Files\\Android\\Android Studio\\jbr',
    'C:\\Program Files\\Android\\Android Studio\\jre',
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'bin', 'java.exe'))) {
      env.JAVA_HOME = dir;
      break;
    }
  }
}

const res = spawnSync(gradleCmd, args, {
  cwd: ANDROID_DIR,
  env,
  stdio: 'inherit',
  shell: isWin,
});

if (res.error) {
  console.error('Failed to execute Gradle:', res.error.message);
  process.exit(1);
}

process.exit(res.status ?? 1);
