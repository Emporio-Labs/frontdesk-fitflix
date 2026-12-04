/**
 * PostHog shared-dashboard embed (Phase 2 US-AN-06).
 *
 * The backend forwards consented, redacted member-app events to PostHog
 * (B-03). The Frontdesk shows one PostHog dashboard, shared from PostHog
 * ("Share" → "Share dashboard publicly" → copy the link), in an iframe.
 *
 * Env: NEXT_PUBLIC_POSTHOG_DASHBOARD_URL, e.g.
 *   https://us.posthog.com/shared/AbC123xyz   (or eu.posthog.com)
 * It is baked in at build time (NEXT_PUBLIC_), and its origin is added to the
 * CSP frame-src in next.config.mjs.
 */

/** PostHog cloud app hosts a shared dashboard may live on. */
export const POSTHOG_APP_HOSTS = ['https://us.posthog.com', 'https://eu.posthog.com', 'https://app.posthog.com']

export type PosthogDashboard =
  | { ok: true; url: string; origin: string }
  | { ok: false; reason: 'missing' | 'invalid' | 'not_https' }

/** Validate the configured URL; only https URLs are embedded. */
export function resolvePosthogDashboard(raw: string | undefined | null): PosthogDashboard {
  const value = (raw ?? '').trim()
  if (!value) return { ok: false, reason: 'missing' }
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    return { ok: false, reason: 'invalid' }
  }
  if (parsed.protocol !== 'https:') return { ok: false, reason: 'not_https' }
  // PostHog's embed mode hides its own header and chrome.
  if (!parsed.searchParams.has('embedded')) parsed.searchParams.set('embedded', '')
  return { ok: true, url: parsed.toString(), origin: parsed.origin }
}
