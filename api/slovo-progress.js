/**
 * ============================================================================
 * Slovo (Слово) — Authenticated Cloud Progress API
 * Endpoint: /api/slovo-progress
 * Strictly gated by HttpOnly session cookie (slovo_sessions).
 * ============================================================================
 */

import {
  getServiceSupabase,
  getHmacSecret,
  applySecurityHeaders,
  verifyMutationOrigin,
  getAuthenticatedUser,
  checkRateLimit,
  parseJsonBody,
  defaultProgressState,
  formatProgressRow,
  sanitizeProgressPayload,
} from './_lib/slovo-security.js';

export default async function handler(req, res) {
  applySecurityHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const supabase = getServiceSupabase();
  if (!supabase || !getHmacSecret()) {
    return res.status(503).json({ error: 'Progress sync service unavailable.' });
  }

  const auth = await getAuthenticatedUser(supabase, req);
  if (!auth) {
    return res
      .status(401)
      .json({ error: 'Please sign in to access cloud Serbian progress.' });
  }

  if (req.method === 'GET') {
    try {
      const { data, error } = await supabase
        .from('slovo_progress')
        .select('*')
        .eq('user_id', auth.user.id)
        .maybeSingle();

      if (error) throw error;

      return res.status(200).json({
        ok: true,
        progress: data ? formatProgressRow(data) : defaultProgressState(),
      });
    } catch (err) {
      console.error('[api/slovo-progress GET]', err.message);
      return res.status(500).json({ error: 'Unable to load progress.' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!verifyMutationOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin.' });
  }

  const limit = await checkRateLimit(
    supabase,
    `progress:user:${auth.user.id}`,
    120,
    900
  );
  if (!limit.allowed) {
    return res.status(429).json({
      error: 'Rate limit exceeded. Please pause briefly before saving again.',
    });
  }

  const body = parseJsonBody(req, 65_536);
  if (body.__tooLarge) {
    return res.status(413).json({ error: 'Progress payload is too large.' });
  }
  const sanitized = sanitizeProgressPayload(body.progress ?? body);

  try {
    const { data, error } = await supabase
      .from('slovo_progress')
      .upsert(
        {
          user_id: auth.user.id,
          ...sanitized,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      progress: formatProgressRow(data),
    });
  } catch (err) {
    console.error('[api/slovo-progress POST]', err.message);
    return res
      .status(500)
      .json({ error: 'Unable to save progress right now.' });
  }
}
