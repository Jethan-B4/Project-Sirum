import { supabase } from './supabase';
import { logger } from '@/lib/logger';

const PING_TIMEOUT_MS = 5000;

/**
 * Server reachability check via the public `keep_alive()` RPC
 * (supabase/migrations/20261120000000_keep_alive.sql).
 *
 * Runs a real query that returns only `now()` — no table data — so it works
 * for both anon and authenticated sessions without tripping RLS. Returns the
 * server timestamp on success, `null` on any failure (offline, DNS, timeout,
 * permission error). Never throws.
 */
export async function keepAlive(): Promise<string | null> {
  try {
    const ping = supabase.rpc('keep_alive');
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), PING_TIMEOUT_MS),
    );
    const result = await Promise.race([ping, timeout]);
    if (!result) return null; // timed out
    const { data, error } = result;
    if (error) {
      logger.warn('keep_alive ping failed', { error: error.message });
      return null;
    }
    return typeof data === 'string' ? data : null;
  } catch (error) {
    logger.warn('keep_alive ping threw', { error: String(error) });
    return null;
  }
}
