#!/usr/bin/env node
/**
 * Cross-platform Gradle runner for Windows (cmd/PowerShell/Git Bash/MSYS2), macOS & Linux.
 * Automatically picks `gradlew.bat` on Windows and `./gradlew` on POSIX, and ensures Gradle
 * runs with a compatible JDK (Java 21–24; Gradle 8.14 fails on Java 25+ with class file major 69
 * and Capacitor 8 compiles targeting Java 21), automatically falling back to Android Studio's JBR
 * or an installed JDK 21 when the active Java is missing or incompatible.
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

const MIN_JAVA_MAJOR = 21;
const MAX_JAVA_MAJOR = 24;
const javaExeName = isWin ? 'java.exe' : 'java';

function javaBinInHome(homeDir) {
  if (!homeDir) return null;
  const bin = path.join(homeDir, 'bin', javaExeName);
  return fs.existsSync(bin) ? bin : null;
}

function getJavaMajorVersion(javaBin) {
  if (!javaBin) return null;
  const probe = spawnSync(javaBin, ['-version'], { encoding: 'utf8', shell: false });
  if (probe.error) return null;
  const output = `${probe.stderr || ''}\n${probe.stdout || ''}`;
  const match =
    output.match(/version\s+"(\d+)(?:\.(\d+))?/i) ||
    output.match(/(?:openjdk|java)\s+(\d+)(?:\.(\d+))?/i);
  if (!match) return null;
  const major = Number(match[1]);
  if (major === 1 && match[2]) return Number(match[2]);
  return Number.isFinite(major) ? major : null;
}

function isCompatibleJava(major) {
  return major !== null && major >= MIN_JAVA_MAJOR && major <= MAX_JAVA_MAJOR;
}

function listSubdirs(parentDir) {
  if (!parentDir || !fs.existsSync(parentDir)) return [];
  try {
    return fs
      .readdirSync(parentDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() || d.isSymbolicLink())
      .map((d) => path.join(parentDir, d.name));
  } catch {
    return [];
  }
}

function collectCandidateJdkHomes(env) {
  const dirs = new Set();
  const add = (p) => {
    if (p) dirs.add(path.normalize(p));
  };

  if (isWin) {
    const pf = env.ProgramFiles || env.PROGRAMFILES || 'C:\\Program Files';
    const localAppData = env.LOCALAPPDATA || '';
    const userProfile = env.USERPROFILE || '';

    add(path.join(pf, 'Android', 'Android Studio', 'jbr'));
    add(path.join(pf, 'Android', 'Android Studio', 'jre'));
    if (localAppData) {
      add(path.join(localAppData, 'Programs', 'Android Studio', 'jbr'));
    }

    const scanRoots = [
      path.join(pf, 'Java'),
      path.join(pf, 'Eclipse Adoptium'),
      path.join(pf, 'Microsoft'),
      path.join(pf, 'Zulu'),
      path.join(pf, 'BellSoft'),
      path.join(pf, 'Amazon Corretto'),
      path.join(pf, 'Semeru'),
      userProfile ? path.join(userProfile, '.jdks') : '',
    ];
    for (const root of scanRoots) {
      for (const sub of listSubdirs(root)) add(sub);
    }
  } else if (process.platform === 'darwin') {
    add('/Applications/Android Studio.app/Contents/jbr/Contents/Home');
    for (const sub of listSubdirs('/Library/Java/JavaVirtualMachines')) {
      add(path.join(sub, 'Contents', 'Home'));
    }
  } else {
    add('/opt/android-studio/jbr');
    for (const sub of listSubdirs('/usr/lib/jvm')) add(sub);
  }

  return [...dirs];
}

function findCompatibleJdk(env) {
  const found = [];
  for (const dir of collectCandidateJdkHomes(env)) {
    const bin = javaBinInHome(dir);
    if (!bin) continue;
    const major = getJavaMajorVersion(bin);
    if (isCompatibleJava(major)) {
      const isAndroidStudioJbr = /android studio/i.test(dir) && /jbr/i.test(dir);
      found.push({ dir, major, isAndroidStudioJbr });
    }
  }
  found.sort((a, b) => {
    // Prefer exact Java 21 (Capacitor 8 target), then Android Studio JBR, then lowest compatible major
    const a21 = a.major === 21 ? 0 : 1;
    const b21 = b.major === 21 ? 0 : 1;
    if (a21 !== b21) return a21 - b21;
    if (a.isAndroidStudioJbr !== b.isAndroidStudioJbr) return a.isAndroidStudioJbr ? -1 : 1;
    return a.major - b.major;
  });
  return found[0] || null;
}

const env = { ...process.env };
const existingJavaHomeKey = Object.keys(env).find((k) => k.toLowerCase() === 'java_home');
const existingJavaHome = existingJavaHomeKey ? env[existingJavaHomeKey] : '';
const activeJavaBin = javaBinInHome(existingJavaHome) || javaExeName;
const activeMajor = getJavaMajorVersion(activeJavaBin);

if (!isCompatibleJava(activeMajor)) {
  const chosen = findCompatibleJdk(env);
  if (chosen) {
    console.log(
      `[run-gradle] Active Java (${activeMajor ?? 'not found'}) is incompatible with Gradle 8.14 / Capacitor 8 (requires Java ${MIN_JAVA_MAJOR}-${MAX_JAVA_MAJOR}). Using: ${chosen.dir} (Java ${chosen.major})`
    );
    for (const k of Object.keys(env)) {
      if (k.toLowerCase() === 'java_home') delete env[k];
    }
    env.JAVA_HOME = chosen.dir;
    const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
    env[pathKey] = `${path.join(chosen.dir, 'bin')}${path.delimiter}${env[pathKey] || ''}`;
  } else if (activeMajor !== null) {
    console.error(
      `[run-gradle] ERROR: Active Java ${activeMajor} is incompatible with Gradle 8.14 / Capacitor 8 (needs Java ${MIN_JAVA_MAJOR}-${MAX_JAVA_MAJOR}, e.g. Android Studio JBR or JDK 21) and no compatible JDK was found automatically.`
    );
    console.error(
      `[run-gradle] Install JDK 21 (or Android Studio) and set JAVA_HOME to it, then retry.`
    );
    process.exit(1);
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
