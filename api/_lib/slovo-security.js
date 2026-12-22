/**
 * ============================================================================
 * Slovo (Слово) — Security, Cryptography, Session & Progress Helpers
 * Mirrors Super Typist hardened architecture (ESM for Vite/Node 20+ on Vercel)
 * ============================================================================
 */

import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const SESSION_COOKIE_NAME = 'slovo_session';
export const SESSION_TTL_SECONDS = 14 * 24 * 60 * 60; // 14 days
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_SCRIPT_MODES = new Set(['cyrillic', 'latin', 'dual']);
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const ALLOWED_ORIGINS = new Set([
  'https://serbian.sarojparajuli.com.np',
  'https://slovo-serbian.vercel.app',
]);
if (process.env.VERCEL_URL) {
  ALLOWED_ORIGINS.add(`https://${process.env.VERCEL_URL}`);
}

let cachedSupabase = null;

export function getServiceSupabase() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) {
    return null;
  }
  if (!cachedSupabase) {
    cachedSupabase = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabase;
}

export function getHmacSecret() {
  const secret = (
    process.env.SLOVO_SESSION_SECRET ||
    process.env.TYPING_SESSION_SECRET ||
    ''
  ).trim();
  if (!secret || secret.length < 16) {
    return null;
  }
  return secret;
}

function isOriginAllowed(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  const isProd =
    process.env.VERCEL_ENV === 'production' ||
    process.env.NODE_ENV === 'production';
  if (
    !isProd &&
    (/^http:\/\/localhost(:\d+)?$/.test(origin) ||
      /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin))
  ) {
    return true;
  }
  return false;
}

export function applySecurityHeaders(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = req.headers.origin || '';
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; frame-ancestors 'none'"
  );
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
}

export function verifyMutationOrigin(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return false;
  }

  const origin = req.headers.origin;
  if (origin) {
    if (!isOriginAllowed(origin)) {
      return false;
    }
  } else if (req.headers.referer) {
    try {
      const refOrigin = new URL(String(req.headers.referer)).origin;
      if (!isOriginAllowed(refOrigin)) {
        return false;
      }
    } catch {
      return false;
    }
  } else if (
    process.env.VERCEL_ENV === 'production' ||
    process.env.NODE_ENV === 'production'
  ) {
    return false;
  }

  const fetchSite = (req.headers['sec-fetch-site'] || '').toLowerCase();
  if (
    fetchSite &&
    fetchSite !== 'same-origin' &&
    fetchSite !== 'same-site' &&
    fetchSite !== 'none'
  ) {
    return false;
  }
  return true;
}

export function getClientIp(req) {
  const vercelIp = req.headers['x-vercel-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  const forwarded = req.headers['x-forwarded-for'];
  const raw =
    vercelIp ||
    realIp ||
    (typeof forwarded === 'string' ? forwarded.split(',')[0] : '') ||
    (req.socket && req.socket.remoteAddress) ||
    'unknown';
  return String(raw).trim().slice(0, 64);
}

export function sanitizeText(val, maxLen = 120) {
  if (typeof val !== 'string') return '';
  return val.replace(CONTROL_CHARS_REGEX, '').trim().slice(0, maxLen);
}

export function normalizeEmail(val) {
  if (typeof val !== 'string') return '';
  const cleaned = val.replace(CONTROL_CHARS_REGEX, '').trim().toLowerCase();
  if (
    cleaned.length < 5 ||
    cleaned.length > 254 ||
    !EMAIL_REGEX.test(cleaned)
  ) {
    return '';
  }
  return cleaned;
}

export function validatePassword(pw) {
  if (typeof pw !== 'string') {
    return 'Password is required.';
  }
  if (pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (pw.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const N = 16384;
    const r = 8;
    const p = 1;
    crypto.scrypt(password, salt, 64, { N, r, p }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt$${N}$${r}$${p}$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

export function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    if (typeof password !== 'string' || typeof storedHash !== 'string') {
      return resolve(false);
    }
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      return resolve(false);
    }
    const N = parseInt(parts[1], 10);
    const r = parseInt(parts[2], 10);
    const p = parseInt(parts[3], 10);
    const salt = parts[4];
    const hashHex = parts[5];
    if (
      !salt ||
      !hashHex ||
      Number.isNaN(N) ||
      Number.isNaN(r) ||
      Number.isNaN(p)
    ) {
      return resolve(false);
    }
    crypto.scrypt(password, salt, 64, { N, r, p }, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        const expected = Buffer.from(hashHex, 'hex');
        if (expected.length !== derivedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(expected, derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

export function hmacHash(purpose, value) {
  const secret = getHmacSecret();
  if (!secret) throw new Error('Server signing secret is not configured.');
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${String(value)}`)
    .digest('hex');
}

export function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  if (!header) return map;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch {
        map[key] = val;
      }
    }
  });
  return map;
}

function isSecureRequest(req) {
  if (
    process.env.VERCEL_ENV === 'production' ||
    process.env.NODE_ENV === 'production'
  ) {
    return true;
  }
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return proto === 'https' || Boolean(req.socket && req.socket.encrypted);
}

function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function createSession(supabase, req, res, userId) {
  const rawToken = generateSessionToken();
  const tokenHash = hmacHash('session', rawToken);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_SECONDS * 1000
  ).toISOString();
  const userAgent = sanitizeText(req.headers['user-agent'] || '', 200);

  const { error } = await supabase.from('slovo_sessions').insert({
    user_id: userId,
    token_hash: tokenHash,
    user_agent: userAgent,
    expires_at: expiresAt,
  });

  if (error) throw error;
  setSessionCookie(req, res, rawToken);
  return { expiresAt };
}

export async function getAuthenticatedUser(supabase, req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 32 || rawToken.length > 128) {
    return null;
  }

  let tokenHash;
  try {
    tokenHash = hmacHash('session', rawToken);
  } catch {
    return null;
  }

  const nowIso = new Date().toISOString();
  const { data: session, error: sessErr } = await supabase
    .from('slovo_sessions')
    .select('id, user_id, expires_at')
    .eq('token_hash', tokenHash)
    .gt('expires_at', nowIso)
    .maybeSingle();

  if (sessErr || !session) {
    return null;
  }

  const { data: user, error: userErr } = await supabase
    .from('slovo_users')
    .select('id, email, display_name, is_verified, created_at')
    .eq('id', session.user_id)
    .maybeSingle();

  if (userErr || !user || !user.is_verified) {
    return null;
  }

  supabase
    .from('slovo_sessions')
    .update({ last_seen_at: nowIso })
    .eq('id', session.id)
    .then(() => {})
    .catch(() => {});

  return { sessionId: session.id, user };
}

export async function revokeCurrentSession(supabase, req, res) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken && supabase) {
    try {
      const tokenHash = hmacHash('session', rawToken);
      await supabase
        .from('slovo_sessions')
        .delete()
        .eq('token_hash', tokenHash);
    } catch {
      // Ignore cleanup errors
    }
  }
  clearSessionCookie(req, res);
}

const localBuckets = new Map();

export async function checkRateLimit(supabase, bucketKey, limit, windowSeconds) {
  const cleanKey = String(bucketKey).slice(0, 128);
  try {
    const { data, error } = await supabase.rpc('slovo_check_rate_limit', {
      p_bucket: cleanKey,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (!error && Array.isArray(data) && data.length > 0) {
      return {
        allowed: Boolean(data[0].allowed),
        remaining: Number(data[0].remaining || 0),
        retryAfter: Number(data[0].retry_after || windowSeconds),
      };
    }
  } catch {
    // Fallback below
  }

  const now = Date.now();
  const rec = localBuckets.get(cleanKey);
  if (!rec || rec.resetAt <= now) {
    localBuckets.set(cleanKey, {
      hits: 1,
      resetAt: now + windowSeconds * 1000,
    });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfter: windowSeconds,
    };
  }
  rec.hits += 1;
  return {
    allowed: rec.hits <= limit,
    remaining: Math.max(0, limit - rec.hits),
    retryAfter: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)),
  };
}

export function parseJsonBody(req, maxBytes = 16_384) {
  const declaredLen = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    return { __tooLarge: true };
  }
  if (req.body && typeof req.body === 'object') {
    try {
      if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > maxBytes) {
        return { __tooLarge: true };
      }
    } catch {
      return {};
    }
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      return { __tooLarge: true };
    }
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

function clampInt(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function defaultProgressState() {
  return {
    version: 2,
    xp: 0,
    streakDays: 0,
    lastPracticeDate: null,
    scriptMode: 'dual',
    lastUnitId: null,
    lastItemIndex: 0,
    completedUnits: {},
    completedItems: {},
    weakItems: {},
  };
}

export function formatProgressRow(row) {
  if (!row) return defaultProgressState();
  return {
    version: 2,
    xp: clampInt(row.xp, 0, 10_000_000, 0),
    streakDays: clampInt(row.streak_days, 0, 10_000, 0),
    lastPracticeDate:
      typeof row.last_practice_date === 'string' &&
      ISO_DATE_REGEX.test(row.last_practice_date)
        ? row.last_practice_date
        : null,
    scriptMode: VALID_SCRIPT_MODES.has(row.script_mode)
      ? row.script_mode
      : 'dual',
    lastUnitId:
      typeof row.last_unit_id === 'string' && row.last_unit_id.length <= 32
        ? row.last_unit_id
        : null,
    lastItemIndex: clampInt(row.last_item_index, 0, 500, 0),
    completedUnits:
      row.completed_units && typeof row.completed_units === 'object'
        ? row.completed_units
        : {},
    completedItems:
      row.completed_items && typeof row.completed_items === 'object'
        ? row.completed_items
        : {},
    weakItems:
      row.weak_items && typeof row.weak_items === 'object' ? row.weak_items : {},
  };
}

export function sanitizeProgressPayload(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const completedUnits = {};
  if (src.completedUnits && typeof src.completedUnits === 'object') {
    for (const [k, v] of Object.entries(src.completedUnits).slice(0, 100)) {
      const unitId = sanitizeText(k, 32);
      if (!unitId || !v || typeof v !== 'object') continue;
      completedUnits[unitId] = {
        unitId,
        completedAt:
          typeof v.completedAt === 'string'
            ? v.completedAt.slice(0, 40)
            : new Date().toISOString(),
        bestAccuracy: clampInt(v.bestAccuracy, 0, 100, 0),
        attempts: clampInt(v.attempts, 1, 10_000, 1),
      };
    }
  }

  const completedItems = {};
  if (src.completedItems && typeof src.completedItems === 'object') {
    for (const [k, v] of Object.entries(src.completedItems).slice(0, 2000)) {
      const itemId = sanitizeText(k, 64);
      if (!itemId) continue;
      completedItems[itemId] = clampInt(v, 0, 10_000, 1);
    }
  }

  const weakItems = {};
  if (src.weakItems && typeof src.weakItems === 'object') {
    for (const [k, v] of Object.entries(src.weakItems).slice(0, 500)) {
      const itemId = sanitizeText(k, 64);
      if (!itemId || !v || typeof v !== 'object') continue;
      weakItems[itemId] = {
        itemId,
        unitId: sanitizeText(v.unitId || '', 32),
        misses: clampInt(v.misses, 1, 1000, 1),
        lastMissedAt:
          typeof v.lastMissedAt === 'string'
            ? v.lastMissedAt.slice(0, 40)
            : new Date().toISOString(),
      };
    }
  }

  const lastPracticeDate =
    typeof src.lastPracticeDate === 'string' &&
    ISO_DATE_REGEX.test(src.lastPracticeDate)
      ? src.lastPracticeDate
      : null;

  const lastUnitId =
    typeof src.lastUnitId === 'string' && src.lastUnitId.trim()
      ? sanitizeText(src.lastUnitId, 32)
      : null;

  return {
    xp: clampInt(src.xp, 0, 10_000_000, 0),
    streak_days: clampInt(src.streakDays, 0, 10_000, 0),
    last_practice_date: lastPracticeDate,
    script_mode: VALID_SCRIPT_MODES.has(src.scriptMode)
      ? src.scriptMode
      : 'dual',
    last_unit_id: lastUnitId,
    last_item_index: clampInt(src.lastItemIndex, 0, 500, 0),
    completed_units: completedUnits,
    completed_items: completedItems,
    weak_items: weakItems,
  };
}
