import { describe, it, expect } from 'vitest'
import { resolvePosthogDashboard } from '@/lib/posthog-dashboard'

describe('AN-06: PostHog shared dashboard embed', () => {
  it('reports a missing URL', () => {
    expect(resolvePosthogDashboard(undefined)).toEqual({ ok: false, reason: 'missing' })
    expect(resolvePosthogDashboard('   ')).toEqual({ ok: false, reason: 'missing' })
  })

  it('rejects junk and non-https links', () => {
    expect(resolvePosthogDashboard('not a url')).toEqual({ ok: false, reason: 'invalid' })
    expect(resolvePosthogDashboard('http://us.posthog.com/shared/abc')).toEqual({ ok: false, reason: 'not_https' })
  })

  it('embeds a shared dashboard in PostHog embed mode', () => {
    const d = resolvePosthogDashboard('https://eu.posthog.com/shared/AbC123')
    expect(d.ok).toBe(true)
    if (d.ok) {
      expect(d.origin).toBe('https://eu.posthog.com')
      expect(d.url).toBe('https://eu.posthog.com/shared/AbC123?embedded=')
    }
  })

  it('keeps an existing embedded flag', () => {
    const d = resolvePosthogDashboard('https://us.posthog.com/shared/x?embedded')
    expect(d.ok && d.url).toBe('https://us.posthog.com/shared/x?embedded')
  })
})
