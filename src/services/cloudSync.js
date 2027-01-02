// Cloud Account & Automatic Offline-First Save Synchronization Service (Supabase + Local Fallback)
// - Zero-friction instant Guest/Anonymous start (no login wall!)
// - Silent debounced cloud sync whenever online + automatic retry on reconnect
// - Conflict detection with safe non-destructive entitlements union (paid purchases are NEVER lost!)
// - Supports real Supabase Auth/PostgREST via native fetch (0 extra bundle bloat) OR local mock cloud for testing.

import { platformService } from './platform.js';
import { isNativeAndroid, nativePlayGamesSignIn } from './nativeBridge.js';
import { isEnglish } from '../i18n/i18n.js';

const SESSION_KEY = 'aog_cloud_session_v1';
const MOCK_CLOUD_KEY = 'aog_mock_supabase_cloud_v1';

function readJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    if (val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota issues safely
  }
}

export class CloudSyncService {
  constructor(saveManager) {
    this.save = saveManager;
    this.supabase = platformService.getSupabaseConfig();
    this.mode = this.supabase.configured ? 'supabase' : 'local_simulator';

    this.session = readJson(SESSION_KEY, null);
    this.syncState = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'conflict' | 'error'
    this.lastError = '';
    this.pendingConflict = null; // { localSummary, cloudSummary, cloudSave }
    this._syncTimer = null;
    this._listeners = new Set();
    this._inboxListeners = new Set();
    this._lastInboxPollAt = 0;

    // Auto-flush pending cloud sync & pull fresh Inbox gifts as soon as device regains internet!
    platformService.onConnectivityChange((online) => {
      if (!online) {
        this._setSyncState('offline');
      } else {
        if (this.save.data.meta.pendingCloudSync) {
          this.syncNow({ silent: true });
        } else {
          this._setSyncState(this.isAuthenticated() ? 'synced' : 'idle');
          this.syncInbox({ silent: true }).catch(() => {});
        }
      }
    });

    // Listen to local save mutations -> queue silent debounced auto-sync!
    this.save.onChange(() => {
      this.scheduleAutoSync();
    });

    // Auto-check cloud Inbox when returning to the game tab/app (throttled) and every 45s while online!
    if (typeof window !== 'undefined' && this.mode === 'supabase') {
      const checkOnForeground = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (!this.isLinkedAccount() || !platformService.isOnline()) return;
        if (Date.now() - this._lastInboxPollAt < 10000) return;
        this.syncInbox({ silent: true }).catch(() => {});
      };
      window.addEventListener('focus', checkOnForeground);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', checkOnForeground);
      }
      this._inboxInterval = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (this.isLinkedAccount() && platformService.isOnline()) {
          this.syncInbox({ silent: true }).catch(() => {});
        }
      }, 45000);
    }
  }

  onChange(cb) {
    this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  onInboxUpdate(cb) {
    this._inboxListeners.add(cb);
    return () => this._inboxListeners.delete(cb);
  }

  _notifyInbox(info) {
    for (const cb of this._inboxListeners) {
      try {
        cb(info);
      } catch {
        // Keep UI listeners safe
      }
    }
  }

  _notify() {
    const snap = this.getStatusSnapshot();
    for (const cb of this._listeners) {
      try {
        cb(snap);
      } catch {
        // Keep UI listeners safe
      }
    }
  }

  _setSyncState(state, err = '') {
    this.syncState = state;
    this.lastError = err;
    this._notify();
  }

  isAuthenticated() {
    if (!this.session || !this.session.userId) return false;
    if (this.mode === 'supabase') return Boolean(this.session.accessToken);
    return true;
  }

  isLinkedAccount() {
    return Boolean(this.session && this.session.authMode && this.session.authMode !== 'guest');
  }

  getStatusSnapshot() {
    const meta = this.save.data.meta || {};
    const online = platformService.isOnline();
    return {
      mode: this.mode,
      supabaseConfigured: this.supabase.configured,
      online,
      platformLabel: platformService.getPlatformLabel(),
      playerId: meta.playerId || 'AOG-0000-0000',
      authMode: this.session?.authMode || meta.authMode || 'guest',
      email: this.session?.email || meta.accountEmail || null,
      displayName: this.session?.displayName || 'Héroe del Panteón',
      syncState: !online ? 'offline' : this.syncState,
      pendingCloudSync: Boolean(meta.pendingCloudSync),
      lastCloudSyncAt: meta.lastCloudSyncAt || null,
      saveRevision: meta.saveRevision || 1,
      lastError: this.lastError,
      hasConflict: Boolean(this.pendingConflict),
      conflict: this.pendingConflict,
    };
  }

  /**
   * Boots offline-first session on startup with zero login friction:
   * - Local Guests play immediately using localStorage/SharedPreferences WITHOUT creating
   *   empty/email-less anonymous rows in Supabase.
   * - Already-linked accounts (email / Play Games) auto-sync seamlessly on boot.
   */
  async initGuestSession() {
    if (!platformService.isOnline()) {
      this._setSyncState('offline');
      return this.getStatusSnapshot();
    }

    if (this.mode === 'supabase') {
      // Clean up any legacy anonymous guest session from older builds so no email-less rows remain
      if (this.session?.authMode === 'guest') {
        const legacyAnon = { ...this.session };
        this.session = null;
        writeJson(SESSION_KEY, null);
        this.save.setAccountMeta({ authMode: 'guest', accountEmail: null });
        this.save.data.meta.lastCloudSyncAt = null;
        await this._cleanupAnonymousRows(legacyAnon);
        this._setSyncState('idle');
        return this.getStatusSnapshot();
      }
      if (!this.isAuthenticated()) {
        this._setSyncState('idle');
        return this.getStatusSnapshot();
      }
    } else if (!this.session) {
      // Local simulator guest session (ready for full UI/conflict/sync testing without external credentials!)
      this.session = {
        userId: `guest_${this.save.data.meta.playerId}`,
        authMode: 'guest',
        email: null,
        displayName: 'Invitado',
      };
      writeJson(SESSION_KEY, this.session);
    }

    await this.syncNow({ silent: true });
    return this.getStatusSnapshot();
  }

  scheduleAutoSync(delayMs = 1800) {
    if (this._syncTimer) clearTimeout(this._syncTimer);
    if (!platformService.isOnline()) {
      this._setSyncState('offline');
      return;
    }
    if (this.mode === 'supabase' && !this.isLinkedAccount()) {
      this._setSyncState('idle');
      return;
    }
    this._syncTimer = setTimeout(() => {
      this._syncTimer = null;
      this.syncNow({ silent: true });
    }, delayMs);
  }

  // ==================== AUTHENTICATION (LINK / SIGN IN / SIGN OUT) ====================

  /**
   * Links the current Guest progress to an Email + Password account (or registers a new account preserving progress).
   */
  async registerOrLinkEmail(email, password) {
    const en = isEnglish();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || String(password || '').length < 6) {
      return {
        ok: false,
        error: en
          ? 'Enter a valid email and a password of at least 6 characters.'
          : 'Ingresa un correo válido y una contraseña de al menos 6 caracteres.',
      };
    }
    if (!platformService.isOnline()) {
      return {
        ok: false,
        error: en
          ? 'No internet connection. Your progress is safe locally; link when back online.'
          : 'Sin conexión a internet. Tu progreso sigue seguro en local; vincula al conectarte.',
      };
    }

    if (this.mode === 'supabase') {
      try {
        const prevAnonSession =
          this.session?.authMode === 'guest' && this.session?.accessToken && this.session?.userId
            ? { ...this.session }
            : null;

        // Always create a real permanent email+password account via POST /auth/v1/signup.
        const res = await fetch(`${this.supabase.url}/auth/v1/signup`, {
          method: 'POST',
          headers: {
            apikey: this.supabase.anonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: cleanEmail,
            password,
            data: { player_code: this.save.data.meta.playerId },
          }),
        });
        const data = await res.json().catch(() => ({}));
        const rawErr = `${data.error_code || ''} ${data.code || ''} ${data.msg || ''} ${data.message || ''} ${data.error_description || ''}`;

        if (res.status === 429 || /over_email_send_rate_limit|rate limit/i.test(rawErr)) {
          return {
            ok: false,
            rateLimited: true,
            error: en
              ? 'Supabase free email limit reached (2/hour). Disable "Confirm email" in Supabase → Authentication → Providers → Email (Save) for instant registration.'
              : 'Límite de correos gratuitos de Supabase alcanzado (2/hora). Desactiva "Confirm email" en Supabase → Authentication → Providers → Email (Save) para registrar cuentas al instante.',
          };
        }

        // Case 1: Explicit duplicate-email error (when "Confirm email" is OFF)
        const explicitDuplicate =
          !res.ok &&
          (data.error_code === 'user_already_exists' ||
            /already registered|already exists|duplicate/i.test(rawErr));
        // Case 2: Anti-enumeration obfuscated duplicate (HTTP 200 with empty identities[] when "Confirm email" is ON)
        const userObj = data.user || (data.id ? data : null);
        const obfuscatedDuplicate =
          res.ok && Array.isArray(userObj?.identities) && userObj.identities.length === 0;

        if (explicitDuplicate || obfuscatedDuplicate) {
          return {
            ok: false,
            alreadyRegistered: true,
            error: en
              ? 'An account is already registered with that email. Switch to "Sign In" with your password.'
              : 'Ya existe una cuenta registrada con ese correo. Usa «Iniciar Sesión» con tu contraseña.',
          };
        }

        if (!res.ok) {
          return {
            ok: false,
            error:
              data.msg ||
              data.message ||
              data.error_description ||
              (en ? 'Could not create account.' : 'No se pudo crear la cuenta.'),
          };
        }

        const nextAccessToken = data.access_token || '';
        const nextRefreshToken = data.refresh_token || '';
        if (!nextAccessToken) {
          return {
            ok: true,
            pendingConfirmation: true,
            message: en
              ? `📧 Confirmation link sent to ${cleanEmail}. Confirm your email and then Sign In (or disable "Confirm email" in Supabase Auth → Providers → Email for instant access).`
              : `📧 Te enviamos un enlace de confirmación a ${cleanEmail}. Confirma tu correo y luego pulsa «Iniciar Sesión» (o desactiva "Confirm email" en Supabase → Providers → Email para acceso inmediato).`,
          };
        }

        // Remove temporary anonymous guest rows so player_code transfers cleanly without duplicates
        await this._cleanupAnonymousRows(prevAnonSession);

        this.session = {
          userId: userObj?.id || this.session?.userId,
          accessToken: nextAccessToken,
          refreshToken: nextRefreshToken,
          authMode: 'email',
          email: cleanEmail,
          displayName: cleanEmail.split('@')[0],
        };
        writeJson(SESSION_KEY, this.session);
        this.save.setAccountMeta({ authMode: 'email', accountEmail: cleanEmail });
        await this.syncNow({ silent: false });
        return {
          ok: true,
          message: en
            ? `☁️ Account created & linked to ${cleanEmail}`
            : `☁️ Cuenta creada y vinculada a ${cleanEmail}`,
        };
      } catch (err) {
        return { ok: false, error: `${en ? 'Network error' : 'Error de red'}: ${err.message}` };
      }
    }

    // Local Simulator Mode (mirrors exact Supabase flow so UI, sync & cross-device switching are 100% testable!)
    const cloudDb = readJson(MOCK_CLOUD_KEY, { accounts: {}, saves: {} });
    const existing = cloudDb.accounts[cleanEmail];
    if (existing) {
      return {
        ok: false,
        alreadyRegistered: true,
        error: en
          ? 'An account is already registered with that email. Switch to "Sign In" with your password.'
          : 'Ya existe una cuenta registrada con ese correo. Usa «Iniciar Sesión» con tu contraseña.',
      };
    }
    const uid = `usr_${Math.random().toString(36).slice(2, 10)}`;
    cloudDb.accounts[cleanEmail] = { userId: uid, email: cleanEmail, password };
    writeJson(MOCK_CLOUD_KEY, cloudDb);

    this.session = {
      userId: uid,
      authMode: 'email',
      email: cleanEmail,
      displayName: cleanEmail.split('@')[0],
    };
    writeJson(SESSION_KEY, this.session);
    this.save.setAccountMeta({ authMode: 'email', accountEmail: cleanEmail });
    await this.syncNow({ silent: false });
    return {
      ok: true,
      message: en
        ? `☁️ Account created & linked to ${cleanEmail} (progress kept)`
        : `☁️ Cuenta creada y vinculada a ${cleanEmail} (progreso conservado)`,
    };
  }

  /**
   * Signs into an existing Email + Password account and checks for cloud save conflicts cleanly.
   */
  async signInWithEmail(email, password) {
    const en = isEnglish();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: en ? 'Enter your email and password.' : 'Ingresa tu correo y contraseña.' };
    }
    if (!platformService.isOnline()) {
      return {
        ok: false,
        error: en ? 'No internet connection to sign in.' : 'Sin conexión a internet para iniciar sesión.',
      };
    }

    if (this.mode === 'supabase') {
      try {
        const localFresh =
          (this.save.data.stats?.runsPlayed || 0) === 0 && (this.save.data.meta?.saveRevision || 1) <= 2;
        const prevAnonSession =
          localFresh && this.session?.authMode === 'guest' && this.session?.accessToken && this.session?.userId
            ? { ...this.session }
            : null;

        const res = await fetch(`${this.supabase.url}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: this.supabase.anonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.access_token) {
          const rawErr = `${data.error_code || ''} ${data.error_description || ''} ${data.msg || ''} ${data.message || ''}`;
          if (/email_not_confirmed|email not confirmed/i.test(rawErr)) {
            return {
              ok: false,
              error: en
                ? 'Your email is not confirmed yet. Check your inbox (or disable "Confirm email" in Supabase Auth).'
                : 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada (o desactiva "Confirm email" en Supabase Auth).',
            };
          }
          if (/invalid_credentials|invalid login|invalid_grant/i.test(rawErr)) {
            return {
              ok: false,
              error: en
                ? 'Incorrect email or password. If you have not registered yet, use "Create / Link Account".'
                : 'Correo o contraseña incorrectos. Si aún no creaste cuenta con ese correo, usa «Crear / Vincular Cuenta».',
            };
          }
          return {
            ok: false,
            error: data.error_description || data.msg || data.message || (en ? 'Invalid credentials.' : 'Credenciales incorrectas.'),
          };
        }

        // Clean up empty temporary guest rows on this device so no duplicate guest remains in Supabase
        await this._cleanupAnonymousRows(prevAnonSession);

        this.session = {
          userId: data.user?.id,
          accessToken: data.access_token,
          refreshToken: data.refresh_token || '',
          authMode: 'email',
          email: cleanEmail,
          displayName: cleanEmail.split('@')[0],
        };
        writeJson(SESSION_KEY, this.session);
        this.save.setAccountMeta({ authMode: 'email', accountEmail: cleanEmail });
        await this.syncNow({ silent: false, checkConflict: true });
        return {
          ok: true,
          message: en ? `☁️ Signed in as ${cleanEmail}` : `☁️ Sesión iniciada como ${cleanEmail}`,
        };
      } catch (err) {
        return { ok: false, error: `${en ? 'Network error' : 'Error de red'}: ${err.message}` };
      }
    }

    // Local Simulator Mode
    const cloudDb = readJson(MOCK_CLOUD_KEY, { accounts: {}, saves: {} });
    const acc = cloudDb.accounts[cleanEmail];
    if (!acc || acc.password !== password) {
      return { ok: false, error: en ? 'Incorrect email or password.' : 'Correo o contraseña incorrectos.' };
    }
    this.session = {
      userId: acc.userId,
      authMode: 'email',
      email: cleanEmail,
      displayName: cleanEmail.split('@')[0],
    };
    writeJson(SESSION_KEY, this.session);
    this.save.setAccountMeta({ authMode: 'email', accountEmail: cleanEmail });
    await this.syncNow({ silent: false, checkConflict: true });
    return {
      ok: true,
      message: en ? `☁️ Signed in as ${cleanEmail}` : `☁️ Sesión iniciada como ${cleanEmail}`,
    };
  }

  /**
   * Native Android Google Play Games Services v2 sign-in via custom PlayGamesPlugin.java.
   */
  async signInWithPlayGames() {
    const en = isEnglish();
    if (!platformService.isOnline()) {
      return {
        ok: false,
        error: en
          ? 'Internet connection required to connect Google Play Games.'
          : 'Requiere conexión a internet para conectar con Google Play Games.',
      };
    }

    if (isNativeAndroid()) {
      const res = await nativePlayGamesSignIn();
      if (res?.ok && res.playerId) {
        const displayName = res.displayName || 'Play Games Player';
        this.session = {
          userId: `gpgs_${res.playerId}`,
          accessToken: this.session?.accessToken || '',
          refreshToken: this.session?.refreshToken || '',
          authMode: 'google',
          email: displayName,
          displayName,
          playGamesPlayerId: res.playerId,
        };
        writeJson(SESSION_KEY, this.session);
        this.save.setAccountMeta({ authMode: 'google', accountEmail: displayName });
        await this.syncNow({ silent: false, checkConflict: true });
        return {
          ok: true,
          message: en
            ? `🎮 Connected with Google Play Games as ${displayName}!`
            : `🎮 ¡Conectado con Google Play Games como ${displayName}!`,
        };
      }
      if (res?.reason === 'not_configured') {
        return {
          ok: false,
          info: true,
          error: en
            ? 'Configure VITE_PLAY_GAMES_APP_ID from Google Play Console to enable Play Games sign-in.'
            : 'Configura tu VITE_PLAY_GAMES_APP_ID desde Google Play Console para activar el inicio con Play Games.',
        };
      }
      return {
        ok: false,
        error:
          res?.error ||
          (en
            ? 'Google Play Games sign-in was cancelled or unavailable on this device.'
            : 'El inicio de sesión con Google Play Games fue cancelado o no está disponible en este dispositivo.'),
      };
    }

    return {
      ok: false,
      info: true,
      error: en
        ? 'Google Play Games works inside the Android APK/AAB build. On Web you can link your email.'
        : 'Google Play Games funciona dentro del APK/AAB de Android. En Web puedes vincular tu correo.',
    };
  }

  signOutToGuest() {
    const en = isEnglish();
    this.pendingConflict = null;
    if (this.mode === 'supabase') {
      this.session = null;
      writeJson(SESSION_KEY, null);
    } else {
      this.session = {
        userId: `guest_${this.save.data.meta.playerId}`,
        authMode: 'guest',
        email: null,
        displayName: en ? 'Guest' : 'Invitado',
      };
      writeJson(SESSION_KEY, this.session);
    }
    this.save.setAccountMeta({ authMode: 'guest', accountEmail: null });
    this._setSyncState(platformService.isOnline() ? 'idle' : 'offline');
    return {
      ok: true,
      message: en
        ? 'Signed out. Continuing as local Guest.'
        : 'Sesión cerrada. Sigues jugando como Invitado local.',
    };
  }

  // ==================== CLOUD SAVE PUSH / PULL & CONFLICT RESOLUTION ====================

  async syncNow({ silent = false, checkConflict = false } = {}) {
    if (!platformService.isOnline()) {
      this._setSyncState('offline');
      return { ok: false, offline: true };
    }
    if (!this.isAuthenticated() || (this.mode === 'supabase' && !this.isLinkedAccount())) {
      const en = isEnglish();
      if (!silent) this._setSyncState('idle');
      return {
        ok: false,
        unauthenticated: true,
        error: en
          ? 'Link an email or sign in first to enable Cloud Save.'
          : 'Vincula un correo o inicia sesión primero para activar el guardado en la nube.',
      };
    }

    this._setSyncState('syncing');

    try {
      const remoteRecord = await this._pullRemoteSave();
      const localRev = this.save.data.meta.saveRevision || 1;
      const localUpdated = this.save.data.meta.updatedAt || 0;

      if (remoteRecord && remoteRecord.saveData) {
        const remoteRev = remoteRecord.saveRevision || 0;
        const remotePlayerId = remoteRecord.saveData?.meta?.playerId;
        const differentDeviceSave =
          Boolean(remotePlayerId && remotePlayerId !== this.save.data.meta.playerId) ||
          (checkConflict && remoteRev !== localRev);

        if (differentDeviceSave || remoteRev > localRev) {
          // If local is untouched fresh save (rev <= 2 & 0 runs), seamlessly pull cloud save without bothering the user!
          const localFresh = (this.save.data.stats?.runsPlayed || 0) === 0 && localRev <= 2;
          if (localFresh && !checkConflict) {
            this.save.applyRemoteSave(remoteRecord.saveData, 'cloud');
            this.save.markCloudSynced();
            this._setSyncState('synced');
            await this.syncInbox({ silent: true });
            return { ok: true, action: 'pulled' };
          }
          // Otherwise, surface a clean visual Conflict Resolution modal!
          this.pendingConflict = {
            localSummary: this._summarizeSave(this.save.data),
            cloudSummary: this._summarizeSave(remoteRecord.saveData),
            cloudSave: remoteRecord.saveData,
            localUpdatedAt: localUpdated,
            cloudUpdatedAt: remoteRecord.updatedAt || remoteRecord.saveData?.meta?.updatedAt || Date.now(),
          };
          this._setSyncState('conflict');
          return { ok: false, conflict: true, details: this.pendingConflict };
        }
      }

      // Local is newer or equal -> push authoritative save to cloud!
      await this._pushRemoteSave(this.save.data);
      this.save.markCloudSynced();
      this._setSyncState('synced');
      await this.syncInbox({ silent: true });
      return { ok: true, action: 'pushed' };
    } catch (err) {
      this._setSyncState('error', err?.message || 'Error al sincronizar');
      return { ok: false, error: err?.message || 'Error al sincronizar' };
    }
  }

  /**
   * Pulls authoritative Web Shop & Admin gifts from Supabase `public.player_inbox`
   * and merges them into `this.save.data.inbox` with immediate badge & toast notifications.
   */
  async syncInbox({ silent = true } = {}) {
    if (!platformService.isOnline()) {
      return { ok: false, offline: true, totalUnclaimed: 0, newlyArrived: 0 };
    }
    if (this.mode !== 'supabase') {
      const totalUnclaimed = (this.save.data.inbox || []).filter((m) => m && !m.claimed).length;
      return { ok: true, totalUnclaimed, newlyArrived: 0 };
    }
    if (!this.isAuthenticated() || !this.isLinkedAccount()) {
      const totalUnclaimed = (this.save.data.inbox || []).filter((m) => m && !m.claimed).length;
      return { ok: false, unauthenticated: true, totalUnclaimed, newlyArrived: 0 };
    }

    this._lastInboxPollAt = Date.now();
    try {
      const uid = encodeURIComponent(this.session.userId);
      const url = `${this.supabase.url}/rest/v1/player_inbox?user_id=eq.${uid}&order=created_at.desc&limit=30`;
      const res = await this._supabaseAuthedFetch(url);
      if (!res.ok) {
        const errMsg = await this._formatSupabaseError(res, 'Inbox');
        if (!silent) this._setSyncState('error', errMsg);
        return { ok: false, error: errMsg, totalUnclaimed: 0, newlyArrived: 0 };
      }
      const rows = await res.json();
      const merged = this.save.mergeRemoteInboxItems(Array.isArray(rows) ? rows : []);
      if (merged.changed || merged.newlyArrived > 0 || !silent) {
        this._notifyInbox(merged);
      }
      return { ok: true, ...merged };
    } catch (err) {
      return { ok: false, error: err?.message || 'Error al consultar el Buzón', totalUnclaimed: 0, newlyArrived: 0 };
    }
  }

  /**
   * Atomically marks a Supabase `public.player_inbox` row as claimed (`claimed = false -> true`).
   * Returning an empty array proves another device already claimed the gift (prevents double-claims!).
   */
  async markRemoteInboxClaimed(inboxId) {
    if (this.mode !== 'supabase' || !this.isLinkedAccount()) {
      return { ok: true, localOnly: true };
    }
    try {
      const uid = encodeURIComponent(this.session.userId);
      const id = encodeURIComponent(String(inboxId));
      const url = `${this.supabase.url}/rest/v1/player_inbox?id=eq.${id}&user_id=eq.${uid}&claimed=eq.false`;
      const res = await this._supabaseAuthedFetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          claimed: true,
          claimed_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        return { ok: false, error: await this._formatSupabaseError(res, 'Inbox claim') };
      }
      const updatedRows = await res.json().catch(() => []);
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        return { ok: false, alreadyClaimedRemotely: true };
      }
      return { ok: true, row: updatedRows[0] };
    } catch (err) {
      return { ok: false, error: err?.message || 'Error al reclamar en la nube' };
    }
  }

  /**
   * Attempts to redeem a server-side promo code created in `/admin/` via Supabase `redeem_promo_code` RPC.
   */
  async redeemRemotePromoCode(code) {
    if (this.mode !== 'supabase' || !this.isLinkedAccount() || !platformService.isOnline()) {
      return { handled: false };
    }
    const en = isEnglish();
    try {
      const res = await this._supabaseAuthedFetch(`${this.supabase.url}/rest/v1/rpc/redeem_promo_code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_code: code }),
      });
      if (res.status === 404) {
        console.warn('[Promo] Supabase RPC `public.redeem_promo_code` not found (HTTP 404). Run supabase/schema.sql.');
        return { handled: false, rpcMissing: true };
      }
      if (!res.ok) {
        const msg = await this._formatSupabaseError(res, 'Promo code');
        console.warn('[Promo] Remote promo lookup failed:', msg);
        return { handled: false, remoteError: msg };
      }
      const data = await res.json().catch(() => null);
      if (!data) return { handled: false };
      if (data.ok) {
        return {
          handled: true,
          ok: true,
          code: data.code || code,
          title: data.title || code,
          reward: data.reward || {},
        };
      }
      if (data.error_code === 'not_found') {
        // Not in Supabase promo_codes -> allow built-in launch codes to be checked as fallback
        return { handled: false };
      }
      const errMap = {
        unauthenticated: en
          ? 'Sign in to your Cloud Account to redeem community promo codes.'
          : 'Inicia sesión en tu Cuenta en la nube para canjear códigos promocionales.',
        already_redeemed: en
          ? `Code "${code}" has already been redeemed on this account.`
          : `El código "${code}" ya fue canjeado en esta cuenta.`,
        expired: en ? `Code "${code}" has expired.` : `El código "${code}" ya expiró.`,
        max_uses_reached: en
          ? `Code "${code}" has reached its redemption limit.`
          : `El código "${code}" alcanzó el límite máximo de usos.`,
      };
      return {
        handled: true,
        ok: false,
        error: errMap[data.error_code] || (en ? `Invalid code "${code}".` : `Código "${code}" inválido.`),
      };
    } catch (err) {
      console.warn('[Promo] Remote promo exception:', err?.message || err);
      return { handled: false };
    }
  }

  /**
   * Resolves a cloud vs local conflict safely while ALWAYS preserving union of purchased entitlements!
   * strategy: 'cloud' | 'local'
   */
  async resolveConflict(strategy = 'cloud') {
    if (!this.pendingConflict) return { ok: false };
    const { cloudSave } = this.pendingConflict;
    this.pendingConflict = null;

    if (strategy === 'cloud') {
      this.save.applyRemoteSave(cloudSave, 'cloud');
    } else {
      // Keep local progression while preserving any cloud-verified paid entitlements!
      this.save.applyRemoteSave(cloudSave, 'merge_entitlements_only');
    }

    if (platformService.isOnline()) {
      await this._pushRemoteSave(this.save.data);
      this.save.markCloudSynced();
      this._setSyncState('synced');
      await this.syncInbox({ silent: true });
    } else {
      this._setSyncState('offline');
    }
    return { ok: true, strategy };
  }

  /**
   * QA/Debug helper: injects a simulated remote cloud save to verify the Conflict Resolution modal end-to-end.
   */
  seedSimulatedCloudSave(customSaveData) {
    if (this.mode !== 'local_simulator' || !this.session?.userId) return false;
    const cloudDb = readJson(MOCK_CLOUD_KEY, { accounts: {}, saves: {} });
    cloudDb.saves[this.session.userId] = {
      saveRevision: customSaveData?.meta?.saveRevision || 99,
      updatedAt: customSaveData?.meta?.updatedAt || Date.now(),
      saveData: customSaveData,
    };
    writeJson(MOCK_CLOUD_KEY, cloudDb);
    return true;
  }

  _summarizeSave(saveObj) {
    const unlockedCount = Object.values(saveObj?.unlockedGods || {}).filter(Boolean).length;
    return {
      playerId: saveObj?.meta?.playerId || '—',
      essence: saveObj?.essence || 0,
      unlockedGods: unlockedCount,
      victories: saveObj?.stats?.victories || 0,
      runsPlayed: saveObj?.stats?.runsPlayed || 0,
      removeAds: Boolean(saveObj?.entitlements?.removeAds),
      saveRevision: saveObj?.meta?.saveRevision || 1,
      updatedAt: saveObj?.meta?.updatedAt || Date.now(),
    };
  }

  async _refreshAccessToken() {
    if (this.mode !== 'supabase' || !this.session?.refreshToken) return false;
    try {
      const res = await fetch(`${this.supabase.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: this.supabase.anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: this.session.refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => ({}));
      if (!data?.access_token) return false;
      this.session = {
        ...this.session,
        userId: data.user?.id || this.session.userId,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || this.session.refreshToken,
      };
      writeJson(SESSION_KEY, this.session);
      return true;
    } catch {
      return false;
    }
  }

  async _supabaseAuthedFetch(url, options = {}) {
    if (!this.session?.accessToken) {
      await this._refreshAccessToken();
    }
    if (!this.session?.accessToken) {
      const en = isEnglish();
      throw new Error(
        en
          ? 'Session expired. Please sign in again to sync.'
          : 'Sesión expirada. Inicia sesión de nuevo para sincronizar.'
      );
    }

    const doFetch = () =>
      fetch(url, {
        ...options,
        headers: {
          apikey: this.supabase.anonKey,
          Authorization: `Bearer ${this.session.accessToken}`,
          ...(options.headers || {}),
        },
      });

    let res = await doFetch();
    if (res.status === 401 && (await this._refreshAccessToken())) {
      res = await doFetch();
    }
    return res;
  }

  async _formatSupabaseError(res, prefix = '') {
    let body = {};
    try {
      body = await res.json();
    } catch {
      // Ignore non-JSON body
    }
    const code = body?.code ? ` (${body.code})` : '';
    const msg = body?.message || body?.error_description || body?.error || '';
    const en = isEnglish();
    if (res.status === 403 && (body?.code === '42501' || /permission denied/i.test(msg))) {
      return en
        ? `HTTP 403 (42501): Table permissions missing. Re-run the GRANT block in supabase/schema.sql.`
        : `HTTP 403 (42501): Faltan permisos GRANT en Supabase. Ejecuta el bloque GRANT de supabase/schema.sql.`;
    }
    const lead = prefix ? `${prefix} ` : '';
    return `${lead}HTTP ${res.status}${code}${msg ? `: ${msg}` : ''}`;
  }

  async _cleanupAnonymousRows(anonSession) {
    if (this.mode !== 'supabase' || !anonSession?.userId || !anonSession?.accessToken) return;
    const uid = encodeURIComponent(anonSession.userId);
    const headers = {
      apikey: this.supabase.anonKey,
      Authorization: `Bearer ${anonSession.accessToken}`,
    };
    try {
      await Promise.allSettled([
        fetch(`${this.supabase.url}/rest/v1/player_profiles?user_id=eq.${uid}`, { method: 'DELETE', headers }),
        fetch(`${this.supabase.url}/rest/v1/player_saves?user_id=eq.${uid}`, { method: 'DELETE', headers }),
      ]);
    } catch {
      // Non-fatal cleanup
    }
  }

  async _upsertPlayerProfile(payload) {
    const playerCode = payload.meta?.playerId;
    if (!playerCode) return;
    const baseRow = {
      user_id: this.session.userId,
      player_code: playerCode,
      display_name: this.session.displayName || payload.meta?.accountEmail || 'Héroe del Panteón',
      platform_origin: platformService.platform || 'web',
      updated_at: new Date().toISOString(),
    };
    const rowWithEmail = {
      ...baseRow,
      email: this.session.email || payload.meta?.accountEmail || null,
    };
    try {
      const url = `${this.supabase.url}/rest/v1/player_profiles?on_conflict=user_id`;
      const headers = {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      };
      const res = await this._supabaseAuthedFetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(rowWithEmail),
      });
      if (res.status === 400) {
        // Fallback if ALTER TABLE player_profiles ADD COLUMN email hasn't been executed yet
        await this._supabaseAuthedFetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(baseRow),
        });
      }
    } catch {
      // Non-fatal: player_code uniqueness collisions across swapped accounts must never block player_saves sync
    }
  }

  async _pullRemoteSave() {
    if (this.mode === 'supabase') {
      const url = `${this.supabase.url}/rest/v1/player_saves?user_id=eq.${encodeURIComponent(this.session.userId)}&select=*`;
      const res = await this._supabaseAuthedFetch(url);
      if (!res.ok) throw new Error(await this._formatSupabaseError(res));
      const rows = await res.json();
      const row = rows?.[0];
      if (!row) return null;
      return {
        saveRevision: row.save_revision,
        updatedAt: Date.parse(row.updated_at) || Date.now(),
        saveData: row.save_data,
      };
    }

    const cloudDb = readJson(MOCK_CLOUD_KEY, { accounts: {}, saves: {} });
    return cloudDb.saves[this.session.userId] || null;
  }

  async _pushRemoteSave(saveData) {
    const payload = JSON.parse(JSON.stringify(saveData));
    const unlockedSkinIds = Object.keys(payload.unlockedSkins || {}).filter((k) => payload.unlockedSkins[k]);
    const unlockedWeaponSkinIds = Object.keys(payload.unlockedWeaponSkins || {}).filter((k) => payload.unlockedWeaponSkins[k]);
    const unlockedPetSkinIds = Object.keys(payload.unlockedPetSkins || {}).filter((k) => payload.unlockedPetSkins[k]);
    const unlockedEmblemIds = Object.keys(payload.unlockedEmblems || {}).filter((k) => payload.unlockedEmblems[k]);
    const enrichedEntitlements = {
      ...(payload.entitlements || {}),
      ambrosiaFragments: Number(payload.ambrosiaFragments || 0),
      battlePassPremium: Boolean(payload.battlePass?.premium),
      battlePassLevel: Number(payload.battlePass?.level || 1),
      unlockedSkins: unlockedSkinIds,
      unlockedWeaponSkins: unlockedWeaponSkinIds,
      unlockedPetSkins: unlockedPetSkinIds,
      unlockedEmblems: unlockedEmblemIds,
    };
    if (this.mode === 'supabase') {
      const res = await this._supabaseAuthedFetch(`${this.supabase.url}/rest/v1/player_saves?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          user_id: this.session.userId,
          schema_version: payload.meta?.schemaVersion || 2,
          save_revision: payload.meta?.saveRevision || 1,
          save_data: payload,
          entitlements: enrichedEntitlements,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) throw new Error(await this._formatSupabaseError(res, 'Sync push'));
      await this._upsertPlayerProfile(payload);
      return;
    }

    const cloudDb = readJson(MOCK_CLOUD_KEY, { accounts: {}, saves: {} });
    cloudDb.saves[this.session.userId] = {
      saveRevision: payload.meta?.saveRevision || 1,
      updatedAt: Date.now(),
      saveData: payload,
    };
    writeJson(MOCK_CLOUD_KEY, cloudDb);
  }
}
