'use client'

import { useState } from 'react'
import { IconChartDots, IconExternalLink, IconRefresh } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { resolvePosthogDashboard } from '@/lib/posthog-dashboard'

const dashboard = resolvePosthogDashboard(process.env.NEXT_PUBLIC_POSTHOG_DASHBOARD_URL)

const REASONS: Record<string, string> = {
  missing: 'No PostHog dashboard is configured yet.',
  invalid: 'The configured PostHog dashboard link is not a valid URL.',
  not_https: 'The configured PostHog dashboard link must start with https://.',
}

/**
 * App analytics from PostHog (US-AN-06): member-app usage, funnels and
 * retention built in PostHog from the events the backend forwards (B-03).
 */
export default function PosthogAnalyticsPage() {
  const [reloadKey, setReloadKey] = useState(0)

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">App Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Member-app usage from PostHog. Only members who agreed to activity tracking are counted,
            and no names, emails or phone numbers are sent.
          </p>
        </div>
        {dashboard.ok && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              <IconRefresh className="mr-1.5 size-4" /> Reload
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={dashboard.url} target="_blank" rel="noopener noreferrer">
                <IconExternalLink className="mr-1.5 size-4" /> Open in PostHog
              </a>
            </Button>
          </div>
        )}
      </div>

      {dashboard.ok ? (
        <Card className="overflow-hidden p-0">
          <iframe
            key={reloadKey}
            src={dashboard.url}
            title="PostHog app analytics dashboard"
            className="block h-[calc(100vh-12rem)] min-h-[560px] w-full border-0 bg-background"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            loading="lazy"
          />
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Connect a PostHog dashboard</CardTitle>
            <CardDescription>{REASONS[dashboard.reason]}</CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={<IconChartDots className="size-10" />}
              title="No dashboard to show"
              description="In PostHog, open the dashboard, choose Share → Share dashboard publicly, copy the link, and set it as NEXT_PUBLIC_POSTHOG_DASHBOARD_URL in Vercel. Then redeploy."
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
