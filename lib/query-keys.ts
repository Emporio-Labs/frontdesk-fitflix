export const queryKeys = {
  users: {
    all: () => ['users'] as const,
    detail: (id: string) => ['users', id] as const,
    bcaMetrics: (id: string) => ['users', id, 'bca-metrics'] as const,
    reports: (id: string) => ['users', id, 'reports'] as const,
    progressPhotos: (id: string) => ['users', id, 'progress-photos'] as const,
    wearables: (id: string, days: number) => ['users', id, 'wearables', days] as const,
    photoComparison: (id: string, dateA: string, dateB: string, pose?: string) =>
      ['users', id, 'progress-photos', 'compare', dateA, dateB, pose ?? 'all'] as const,
    agenda: (id: string, from?: string, to?: string) =>
      ['users', id, 'agenda', from ?? '', to ?? ''] as const,
    phoneHistory: (id: string) => ['users', id, 'phone-history'] as const,
  },
  admins: {
    all: () => ['admins'] as const,
    detail: (id: string) => ['admins', id] as const,
  },
  doctors: {
    all: () => ['doctors'] as const,
    detail: (id: string) => ['doctors', id] as const,
  },
  trainers: {
    all: () => ['trainers'] as const,
    detail: (id: string) => ['trainers', id] as const,
    profile: () => ['trainers', 'me'] as const,
    myMembers: () => ['trainers', 'me', 'members'] as const,
    publicAll: () => ['trainers', 'public'] as const,
    publicDetail: (id: string) => ['trainers', 'public', id] as const,
  },
  nutritionists: {
    myClients: () => ['nutritionists', 'me', 'clients'] as const,
    myClient: (userId: string) => ['nutritionists', 'me', 'clients', userId] as const,
  },
  slots: {
    all: () => ['slots'] as const,
    detail: (id: string) => ['slots', id] as const,
  },
  bookings: {
    all: () => ['bookings'] as const,
    mine: () => ['bookings', 'me'] as const,
    detail: (id: string) => ['bookings', id] as const,
  },
  appointments: {
    all: () => ['appointments'] as const,
    mine: () => ['appointments', 'me'] as const,
    detail: (id: string) => ['appointments', id] as const,
  },
  schedules: {
    mine: () => ['schedules', 'me'] as const,
    user: (userId: string) => ['schedules', userId] as const,
  },
  memberships: {
    all: () => ['memberships'] as const,
    mine: () => ['memberships', 'me'] as const,
    detail: (id: string) => ['memberships', id] as const,
  },
  membershipPlans: {
    all: () => ['membership-plans'] as const,
    detail: (id: string) => ['membership-plans', id] as const,
    forLocation: (locationId: string) => ['membership-plans', 'location', locationId] as const,
  },
  people: {
    lookup: (q: string) => ['people', 'lookup', q] as const,
  },
  therapies: {
    all: () => ['therapies'] as const,
    detail: (id: string) => ['therapies', id] as const,
  },
  groupClasses: {
    all: () => ['group-classes'] as const,
    detail: (id: string) => ['group-classes', id] as const,
  },
  recordings: {
    all: () => ['recordings'] as const,
  },
  groupClassBookings: {
    all: () => ['group-class-bookings'] as const,
    detail: (id: string) => ['group-class-bookings', id] as const,
  },
  services: {
    all: () => ['services'] as const,
    detail: (id: string) => ['services', id] as const,
  },
  leads: {
    all: () => ['leads'] as const,
    detail: (id: string) => ['leads', id] as const,
    activities: (id: string) => ['leads', id, 'activities'] as const,
    outcomes: () => ['leads', 'outcomes'] as const,
    teamAnalytics: (params: Record<string, string | undefined>) => ['leads', 'team-analytics', params] as const,
  },
  gymVisits: {
    all: (filters?: Record<string, unknown>) =>
      ['gym-visits', 'list', filters ?? {}] as const,
    currentlyIn: () => ['gym-visits', 'currently-in'] as const,
    mine: (limit?: number) => ['gym-visits', 'me', limit ?? null] as const,
    analytics: (range?: Record<string, unknown>) =>
      ['gym-visits', 'analytics', range ?? {}] as const,
  },
  exercises: {
    all: () => ['exercises'] as const,
    list: (filters?: Record<string, any>) => ['exercises', 'list', filters] as const,
    detail: (id: string) => ['exercises', id] as const,
  },
  workoutPlans: {
    all: () => ['workout-plans'] as const,
    list: (filters?: Record<string, any>) => ['workout-plans', 'list', filters] as const,
    detail: (id: string) => ['workout-plans', id] as const,
    assignments: {
      all: () => ['workout-plans', 'assignments'] as const,
      mine: () => ['workout-plans', 'assignments', 'me'] as const,
      today: () => ['workout-plans', 'assignments', 'me', 'today'] as const,
      schedule: (from?: string, to?: string) =>
        ['workout-plans', 'assignments', 'me', 'schedule', from ?? '', to ?? ''] as const,
    },
  },
  workoutSessions: {
    all: () => ['workout-sessions'] as const,
    today: () => ['workout-sessions', 'today'] as const,
    mine: (params?: Record<string, any>) => ['workout-sessions', 'me', params] as const,
    detail: (id: string) => ['workout-sessions', id] as const,
    stats: () => ['workout-sessions', 'stats'] as const,
    history: (params?: Record<string, any>) => ['workout-sessions', 'history', params] as const,
  },
  credits: {
    myBalance: () => ['credits', 'me', 'balance'] as const,
    myHistory: (limit = 50, sourceType?: string) => ['credits', 'me', 'history', limit, sourceType || 'all'] as const,
    userBalance: (userId: string) => ['credits', 'users', userId, 'balance'] as const,
    userHistory: (userId: string, limit = 50, sourceType?: string) =>
      ['credits', 'users', userId, 'history', limit, sourceType || 'all'] as const,
  },
  onboarding: {
    all: () => ['onboarding'] as const,
    mine: () => ['onboarding', 'me'] as const,
    byUser: (userId: string) => ['onboarding', 'user', userId] as const,
  },
  nutritionistBookings: {
    all: () => ['nutritionist-bookings'] as const,
    detail: (id: string) => ['nutritionist-bookings', id] as const,
  },
  sportsScientistBookings: {
    all: () => ['sports-scientist-bookings'] as const,
    detail: (id: string) => ['sports-scientist-bookings', id] as const,
  },
  invoices: {
    all: () => ['invoices'] as const,
    detail: (id: string) => ['invoices', id] as const,
  },
  dashboard: {
    metrics: () => ['dashboard', 'metrics'] as const,
  },
  community: {
    all: () => ['community'] as const,
    posts: (filters?: Record<string, string>) => ['community', 'posts', filters ?? {}] as const,
    post: (id: string) => ['community', 'posts', id] as const,
    comments: (postId: string) => ['community', 'posts', postId, 'comments'] as const,
    versions: (postId: string) => ['community', 'posts', postId, 'versions'] as const,
    reports: () => ['community', 'reports'] as const,
    users: (filters?: Record<string, string>) => ['community', 'users', filters ?? {}] as const,
    user: (id: string) => ['community', 'users', id] as const,
  },
  nutrition: {
    all: () => ['nutrition'] as const,
    members: () => ['nutrition', 'members'] as const,
    foods: (search?: string) => ['nutrition', 'foods', search ?? ''] as const,
    recipes: (search?: string) => ['nutrition', 'recipes', search ?? ''] as const,
    templates: {
      all: () => ['nutrition', 'templates'] as const,
    },
    plans: {
      all: (userId?: string) => ['nutrition', 'plans', userId ?? 'all'] as const,
      detail: (id: string) => ['nutrition', 'plans', id] as const,
      mine: () => ['nutrition', 'plans', 'me'] as const,
    },
    mealLogs: (planId: string, date?: string, userId?: string) =>
      ['nutrition', 'meal-logs', planId, date ?? '', userId ?? ''] as const,
    hydration: (userId: string, date?: string) =>
      ['nutrition', 'hydration', userId, date ?? ''] as const,
    adherence: (userId: string, from?: string, to?: string) =>
      ['nutrition', 'adherence', userId, from ?? '', to ?? ''] as const,
    progress: (userId: string) => ['nutrition', 'progress', userId] as const,
    assessment: (userId: string) =>
      ['nutrition', 'assessment', userId] as const,
  },
  liveSessions: {
    all: () => ['live-sessions'] as const,
    detail: (id: string) => ['live-sessions', id] as const,
    allDeliveryTypes: () => ['live-sessions', 'all-delivery-types'] as const,
  },
  settings: {
    conference: () => ['settings', 'conference'] as const,
    billing: () => ['settings', 'billing'] as const,
  },
  locations: {
    all: (includeInactive?: boolean) =>
      ['locations', includeInactive ? 'with-inactive' : 'active'] as const,
    detail: (id: string) => ['locations', id] as const,
    settings: (id: string) => ['locations', id, 'settings'] as const,
  },
  // Promotions are location-scoped, so callers pass these through `scopedKey`
  // from the location scope provider before use.
  promotions: {
    all: (includeInactive?: boolean) =>
      ['promotions', includeInactive ? 'with-inactive' : 'live'] as const,
    detail: (id: string) => ['promotions', id] as const,
  },
  // Deliberately not location-scoped: a person's in-app activity is theirs
  // wherever the staff member reading it happens to be sitting.
  activity: {
    summary: (userId: string) => ['activity', 'summary', userId] as const,
  },
  // Also global — the app fetches one copy map for every user and branch.
  content: {
    all: () => ['content'] as const,
  },
  analytics: {
    funnels: (type: 'signup' | 'booking', params?: Record<string, any>) =>
      ['analytics', 'funnels', type, params ?? {}] as const,
  },
  operationalAlerts: {
    all: (params?: Record<string, any>) => ['operational-alerts', params ?? {}] as const,
    active: (branchId?: string | null) => ['operational-alerts', 'active', branchId ?? 'all'] as const,
  },
  alertRules: {
    all: () => ['alert-rules'] as const,
  },
  branchBoard: {
    all: (branchId?: string | null, timeframe: string = 'today') =>
      ['branch-board', branchId ?? 'all', timeframe] as const,
  },
  alertReports: {
    sla: (params?: Record<string, any>) => ['alert-reports', 'sla', params ?? {}] as const,
  },
  chat: {
    all: () => ['chat'] as const,
    conversations: () => ['chat', 'conversations'] as const,
    unread: () => ['chat', 'unread'] as const,
    messages: (conversationId: string) => ['chat', 'messages', conversationId] as const,
    contacts: (search?: string) => ['chat', 'contacts', search ?? ''] as const,
    policy: () => ['chat', 'policy'] as const,
    people: (role?: string, search?: string) => ['chat', 'people', role ?? 'staff', search ?? ''] as const,
    reports: (status?: string) => ['chat', 'reports', status ?? 'all'] as const,
    adminConversations: (search?: string) => ['chat', 'admin-conversations', search ?? ''] as const,
    adminConversation: (id: string) => ['chat', 'admin-conversation', id] as const,
  },
}
