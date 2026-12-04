'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { IconPlus, IconEdit, IconTrash, IconRefresh, IconUsers, IconShieldHalf, IconEye, IconEyeOff, IconSearch, IconFilterOff, IconX } from '@tabler/icons-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser } from '@/hooks/use-users'
import { useAdmins, useCreateAdmin, useUpdateAdmin, useDeleteAdmin } from '@/hooks/use-admins'
import { useMemberships } from '@/hooks/use-memberships'
import { useMembershipPlans } from '@/hooks/use-membership-plans'
import { User, CreateUserPayload, MEMBER_TYPE_LABELS, type MemberType } from '@/lib/services/user.service'
import { Admin } from '@/lib/services/admin.service'
import { StatusBadge } from '@/components/status-badge'
import { UserDetailsDialog } from '@/components/users/user-details-dialog'
import { useLocationScope } from '@/components/location-scope-provider'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { toIsoDay } from '@/components/sales/sale-utils'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const GENDER_OPTIONS = ['Male', 'Female', 'Others']

const MEMBER_DRAFT_KEY = 'create_member_form_draft'

// Select value for "no home club"; Radix Select can't hold an empty string.
const NO_HOME_CLUB = 'none'

type MemberFormState = {
  username: string
  email: string
  phone: string
  password: string
  age: string
  gender: string
  healthGoalsInput: string
  homeClubId: string
  memberType: MemberType
}

function defaultMemberForm(homeClubId = NO_HOME_CLUB): MemberFormState {
  return {
    username: '',
    email: '',
    phone: '',
    password: '',
    age: '',
    gender: 'Male',
    healthGoalsInput: '',
    homeClubId,
    memberType: 'offline',
  }
}

function saveMemberDraft(data: MemberFormState) {
  try {
    sessionStorage.setItem(MEMBER_DRAFT_KEY, JSON.stringify(data))
  } catch (e) {}
}

function loadMemberDraft(): MemberFormState | null {
  try {
    const item = sessionStorage.getItem(MEMBER_DRAFT_KEY)
    return item ? JSON.parse(item) : null
  } catch (e) {
    return null
  }
}

function clearMemberDraft() {
  try {
    sessionStorage.removeItem(MEMBER_DRAFT_KEY)
  } catch (e) {}
}

const ADMIN_DRAFT_KEY = 'create_admin_form_draft'

type AdminFormState = {
  adminName: string
  email: string
  phone: string
  password: string
}

function defaultAdminForm(): AdminFormState {
  return {
    adminName: '',
    email: '',
    phone: '',
    password: '',
  }
}

function saveAdminDraft(data: AdminFormState) {
  try {
    sessionStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(data))
  } catch (e) {}
}

function loadAdminDraft(): AdminFormState | null {
  try {
    const item = sessionStorage.getItem(ADMIN_DRAFT_KEY)
    return item ? JSON.parse(item) : null
  } catch (e) {
    return null
  }
}

function clearAdminDraft() {
  try {
    sessionStorage.removeItem(ADMIN_DRAFT_KEY)
  } catch (e) {}
}

type OnboardingState = 'completed' | 'in_progress' | 'not_started'

function deriveOnboardingState(user: User): OnboardingState {
  const status = user.onboardingStatus
  if (status?.onboardingCompleted || user.onboarded) return 'completed'
  if (status?.currentStep && status.currentStep !== 'HEALTH_MARKERS') return 'in_progress'
  if (status?.completedSteps && status.completedSteps.length > 0) return 'in_progress'
  if (
    status?.healthMarkersCompleted ||
    status?.healthGoalsCompleted ||
    status?.consentCompleted ||
    status?.reportsUploaded ||
    status?.nutritionistBooked
  ) {
    return 'in_progress'
  }
  return 'not_started'
}

export default function UsersPage() {
  // Member state
  const [memberSearch, setMemberSearch] = useState('')
  const [membershipFilter, setMembershipFilter] = useState<'all' | 'unassigned' | 'assigned_active' | 'assigned_paused' | 'assigned_any'>('all')
  const [planFilter, setPlanFilter] = useState<string>('all')
  const [onboardingFilter, setOnboardingFilter] = useState<'all' | 'completed' | 'in_progress' | 'not_started' | 'incomplete'>('all')
  const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [memberForm, setMemberForm] = useState<MemberFormState>(defaultMemberForm())
  // With one branch there is nothing to choose: the field stays hidden and the
  // backend leaves the home club as it is.
  const { locations, selectedLocationId, isSingleLocation } = useLocationScope()
  const locationNameById = useMemo(
    () => new Map(locations.map((l) => [l._id, l.name])),
    [locations]
  )
  const [memberFormErrors, setMemberFormErrors] = useState<Record<string, string>>({})
  const [memberPage, setMemberPage] = useState(1)
  const [showPassword, setShowPassword] = useState(false)
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false)
  const [selectedDetailUser, setSelectedDetailUser] = useState<User | null>(null)
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false)

  // Auto-persist form draft to sessionStorage while filling in Create mode
  useEffect(() => {
    if (isMemberDialogOpen && !editingUser) {
      saveMemberDraft(memberForm)
    }
  }, [memberForm, isMemberDialogOpen, editingUser])

  const isMemberFormDirty = useMemo(() => {
    if (editingUser) {
      return (
        memberForm.username !== (editingUser.username || '') ||
        memberForm.email !== (editingUser.email || '') ||
        memberForm.phone !== (editingUser.phone || '') ||
        memberForm.password !== '' ||
        memberForm.age !== String(editingUser.age ?? '') ||
        memberForm.gender !== (editingUser.gender || 'Male') ||
        memberForm.healthGoalsInput !== (editingUser.healthGoals?.join(', ') || '') ||
        memberForm.homeClubId !== (editingUser.homeClubId || NO_HOME_CLUB) ||
        memberForm.memberType !== (editingUser.memberType || 'offline')
      )
    }
    return Boolean(
      memberForm.username.trim() ||
      memberForm.email.trim() ||
      memberForm.phone.trim() ||
      memberForm.password.trim() ||
      memberForm.age.trim() ||
      memberForm.healthGoalsInput.trim() ||
      (memberForm.gender && memberForm.gender !== 'Male')
    )
  }, [memberForm, editingUser])

  const handleCloseMemberDialog = () => {
    if (isMemberFormDirty) {
      setShowUnsavedConfirm(true)
    } else {
      if (!editingUser) {
        clearMemberDraft()
      }
      setIsMemberDialogOpen(false)
      resetMemberForm()
    }
  }

  const openCreateMemberModal = () => {
    setEditingUser(null)
    setMemberFormErrors({})
    setShowPassword(false)
    setShowUnsavedConfirm(false)
    // A new member joins the branch the desk is looking at, unless they pick another.
    const defaultHomeClub = (!isSingleLocation && selectedLocationId) || NO_HOME_CLUB
    const draft = loadMemberDraft()
    if (draft) {
      setMemberForm({ ...draft, homeClubId: draft.homeClubId || defaultHomeClub })
    } else {
      setMemberForm(defaultMemberForm(defaultHomeClub))
    }
    setIsMemberDialogOpen(true)
  }

  // Admin state
  const [adminSearch, setAdminSearch] = useState('')
  const [isAdminDialogOpen, setIsAdminDialogOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null)
  const [adminForm, setAdminForm] = useState({ adminName: '', email: '', phone: '', password: '' })
  const [adminPage, setAdminPage] = useState(1)
  const [showAdminPassword, setShowAdminPassword] = useState(false)
  const [showAdminUnsavedConfirm, setShowAdminUnsavedConfirm] = useState(false)

  // Auto-persist admin form draft to sessionStorage while filling in Create mode
  useEffect(() => {
    if (isAdminDialogOpen && !editingAdmin) {
      saveAdminDraft(adminForm)
    }
  }, [adminForm, isAdminDialogOpen, editingAdmin])

  const isAdminFormDirty = useMemo(() => {
    if (editingAdmin) {
      return (
        adminForm.adminName !== (editingAdmin.adminName || '') ||
        adminForm.email !== (editingAdmin.email || '') ||
        adminForm.phone !== (editingAdmin.phone || '') ||
        adminForm.password !== ''
      )
    }
    return Boolean(
      adminForm.adminName.trim() ||
      adminForm.email.trim() ||
      adminForm.phone.trim() ||
      adminForm.password.trim()
    )
  }, [adminForm, editingAdmin])

  const handleCloseAdminDialog = () => {
    if (isAdminFormDirty) {
      setShowAdminUnsavedConfirm(true)
    } else {
      if (!editingAdmin) {
        clearAdminDraft()
      }
      setIsAdminDialogOpen(false)
      resetAdminForm()
    }
  }

  const openCreateAdminModal = () => {
    setEditingAdmin(null)
    setShowAdminPassword(false)
    setShowAdminUnsavedConfirm(false)
    const draft = loadAdminDraft()
    if (draft) {
      setAdminForm(draft)
    } else {
      setAdminForm(defaultAdminForm())
    }
    setIsAdminDialogOpen(true)
  }
  const itemsPerPage = 12

  const { data: allUsers = [], isLoading: usersLoading, isError: usersError, refetch: refetchUsers } = useUsers()
  // Everything below (counts, pills, the list) is for the selected branch: its
  // members, plus members with no home club yet so the desk can still find and
  // assign them.
  const users = useMemo(() => {
    if (isSingleLocation || !selectedLocationId) return allUsers
    return allUsers.filter((u) => !u.homeClubId || u.homeClubId === selectedLocationId)
  }, [allUsers, isSingleLocation, selectedLocationId])
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()
  const { data: memberships = [] } = useMemberships()
  const { data: membershipPlans = [] } = useMembershipPlans()

  const { data: admins = [], isLoading: adminsLoading, isError: adminsError, refetch: refetchAdmins } = useAdmins()
  const createAdmin = useCreateAdmin()
  const updateAdmin = useUpdateAdmin()
  const deleteAdmin = useDeleteAdmin()

  const membershipsByUserKey = useMemo(() => {
    const mapping = new Map<string, (typeof memberships)[number]>()
    memberships.forEach((membership) => {
      // Expired/cancelled memberships don't count as "currently assigned" —
      // only Active/Paused should block re-assignment or show as the member's plan.
      if (membership.status !== 'Active' && membership.status !== 'Paused') {
        return
      }
      const key = (membership.userId || '').trim().toLowerCase()
      if (key) {
        mapping.set(key, membership)
      }
    })
    return mapping
  }, [memberships])

  const getUserMembership = (user: User) => {
    const keys = [user._id, user.username, user.email, user.phone]
      .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      .map((value) => value.trim().toLowerCase())
    return keys.map((key) => membershipsByUserKey.get(key)).find(Boolean)
  }

  const availablePlanNames = useMemo(() => {
    const set = new Set<string>()
    membershipPlans.forEach((p) => {
      if (p.planName) set.add(p.planName)
    })
    memberships.forEach((m) => {
      if (m.planName) set.add(m.planName)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [membershipPlans, memberships])

  const memberCounts = useMemo(() => {
    let unassigned = 0
    let active = 0
    let paused = 0
    let incompleteOnboarding = 0

    users.forEach((user) => {
      const m = getUserMembership(user)
      if (!m) {
        unassigned++
      } else if (m.status === 'Active') {
        active++
      } else if (m.status === 'Paused') {
        paused++
      }

      const ob = deriveOnboardingState(user)
      if (ob !== 'completed') {
        incompleteOnboarding++
      }
    })

    return {
      total: users.length,
      unassigned,
      active,
      paused,
      incompleteOnboarding,
    }
  }, [users, membershipsByUserKey])

  const handleSelectQuickPill = (pill: 'all' | 'unassigned' | 'active' | 'paused' | 'incomplete_onboarding') => {
    setMemberPage(1)
    if (pill === 'all') {
      setMembershipFilter('all')
      setPlanFilter('all')
      setOnboardingFilter('all')
    } else if (pill === 'unassigned') {
      setMembershipFilter('unassigned')
      setPlanFilter('all')
      setOnboardingFilter('all')
    } else if (pill === 'active') {
      setMembershipFilter('assigned_active')
      setPlanFilter('all')
      setOnboardingFilter('all')
    } else if (pill === 'paused') {
      setMembershipFilter('assigned_paused')
      setPlanFilter('all')
      setOnboardingFilter('all')
    } else if (pill === 'incomplete_onboarding') {
      setOnboardingFilter('incomplete')
      setMembershipFilter('all')
      setPlanFilter('all')
    }
  }

  const activeQuickPill = useMemo(() => {
    if (membershipFilter === 'unassigned' && planFilter === 'all' && onboardingFilter === 'all') {
      return 'unassigned'
    }
    if (membershipFilter === 'assigned_active' && planFilter === 'all' && onboardingFilter === 'all') {
      return 'active'
    }
    if (membershipFilter === 'assigned_paused' && planFilter === 'all' && onboardingFilter === 'all') {
      return 'paused'
    }
    if (onboardingFilter === 'incomplete' && membershipFilter === 'all' && planFilter === 'all') {
      return 'incomplete_onboarding'
    }
    if (membershipFilter === 'all' && planFilter === 'all' && onboardingFilter === 'all') {
      return 'all'
    }
    return 'custom'
  }, [membershipFilter, planFilter, onboardingFilter])

  const isAnyFilterActive = Boolean(
    memberSearch.trim() ||
    membershipFilter !== 'all' ||
    planFilter !== 'all' ||
    onboardingFilter !== 'all'
  )

  const handleResetFilters = () => {
    setMemberSearch('')
    setMembershipFilter('all')
    setPlanFilter('all')
    setOnboardingFilter('all')
    setMemberPage(1)
  }

  // Membership dates are stored at branch (IST) midnight: read them as IST days.
  const formatDateOnly = (value?: string) => toIsoDay(value) || '-'

  const formatJoinedDate = (dateVal?: string) => {
    if (!dateVal) return '—'
    const parsed = new Date(dateVal)
    if (Number.isNaN(parsed.getTime())) return dateVal.split('T')[0] || dateVal
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
  }

  // --- Member helpers ---
  const filteredUsers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase()

    return users.filter((u) => {
      // 1. Text Search (username, email, phone)
      if (query) {
        const matchesUsername = u.username.toLowerCase().includes(query)
        const matchesEmail = Boolean(u.email && u.email.toLowerCase().includes(query))
        const matchesPhone = Boolean(u.phone && u.phone.includes(query))
        if (!matchesUsername && !matchesEmail && !matchesPhone) return false
      }

      const membership = getUserMembership(u)

      // 2. Membership status filter
      if (membershipFilter === 'unassigned') {
        if (membership) return false
      } else if (membershipFilter === 'assigned_active') {
        if (!membership || membership.status !== 'Active') return false
      } else if (membershipFilter === 'assigned_paused') {
        if (!membership || membership.status !== 'Paused') return false
      } else if (membershipFilter === 'assigned_any') {
        if (!membership) return false
      }

      // 3. Plan Name filter
      if (planFilter !== 'all') {
        if (!membership || membership.planName !== planFilter) return false
      }

      // 4. Onboarding status filter
      const obState = deriveOnboardingState(u)
      if (onboardingFilter === 'completed' && obState !== 'completed') return false
      if (onboardingFilter === 'in_progress' && obState !== 'in_progress') return false
      if (onboardingFilter === 'not_started' && obState !== 'not_started') return false
      if (onboardingFilter === 'incomplete' && obState === 'completed') return false

      return true
    })
  }, [users, memberSearch, membershipFilter, planFilter, onboardingFilter, membershipsByUserKey])

  const totalMemberPages = Math.ceil(filteredUsers.length / itemsPerPage)
  const activeMemberPage = Math.max(1, Math.min(memberPage, totalMemberPages || 1))
  const memberStartIndex = (activeMemberPage - 1) * itemsPerPage
  const paginatedUsers = filteredUsers.slice(memberStartIndex, memberStartIndex + itemsPerPage)

  const resetMemberForm = () => {
    setMemberForm(defaultMemberForm())
    setMemberFormErrors({})
    setEditingUser(null)
    setShowPassword(false)
    setShowUnsavedConfirm(false)
  }

  const validateMemberForm = (): boolean => {
    const errors: Record<string, string> = {}
    if (!memberForm.username.trim()) errors.username = 'Username is required'
    if (memberForm.email && memberForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberForm.email.trim())) {
      errors.email = 'Invalid email format'
    }
    
    if (!editingUser) {
      if (!memberForm.phone.trim()) {
        errors.phone = 'Phone is required'
      } else {
        const cleanPhone = memberForm.phone.replace(/[\s\-()]/g, '')
        const indianPhoneRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/
        if (!indianPhoneRegex.test(cleanPhone)) {
          errors.phone = 'Please enter a valid Indian mobile number (e.g. +91 98765 43210 or 9876543210)'
        }
      }
    }

    if (!memberForm.age || Number(memberForm.age) < 1 || Number(memberForm.age) > 130) errors.age = 'Age must be between 1 and 130'
    if (!editingUser && memberForm.password) {
      if (memberForm.password.length < 8) {
        errors.password = 'Password must be at least 8 characters'
      } else if (!/[A-Za-z]/.test(memberForm.password)) {
        errors.password = 'Password must include at least one letter'
      } else if (!/\d/.test(memberForm.password)) {
        errors.password = 'Password must include at least one number'
      }
    }
    setMemberFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleOpenEditUser = (user: User) => {
    setEditingUser(user)
    setMemberForm({
      username: user.username, email: user.email || '', phone: user.phone,
      password: '', age: String(user.age ?? ''), gender: user.gender,
      healthGoalsInput: user.healthGoals.join(', '),
      homeClubId: user.homeClubId || NO_HOME_CLUB,
      memberType: user.memberType || 'offline',
    })
    setIsMemberDialogOpen(true)
  }

  const handleMemberSubmit = async () => {
    if (!validateMemberForm()) return
    const healthGoals = memberForm.healthGoalsInput.split(',').map(s => s.trim()).filter(Boolean)
    const cleanPhone = memberForm.phone.replace(/[\s\-()]/g, '')
    const homeClubId = memberForm.homeClubId === NO_HOME_CLUB ? null : memberForm.homeClubId
    try {
      if (editingUser) {
        const homeClubChanged = homeClubId !== (editingUser.homeClubId || null)
        const memberTypeChanged = memberForm.memberType !== (editingUser.memberType || 'offline')
        await updateUser.mutateAsync({
          id: editingUser._id,
          payload: {
            username: memberForm.username, age: Number(memberForm.age), gender: memberForm.gender, healthGoals,
            ...(!isSingleLocation && homeClubChanged ? { homeClubId } : {}),
            ...(memberTypeChanged ? { memberType: memberForm.memberType } : {}),
          },
        })
      } else {
        const payload: CreateUserPayload = {
          username: memberForm.username,
          phone: cleanPhone,
          age: Number(memberForm.age),
          gender: memberForm.gender,
          healthGoals,
          memberType: memberForm.memberType,
        }
        if (memberForm.email.trim()) {
          payload.email = memberForm.email.trim()
        }
        if (memberForm.password.trim()) {
          payload.password = memberForm.password.trim()
        }
        if (!isSingleLocation && homeClubId) {
          payload.homeClubId = homeClubId
        }
        await createUser.mutateAsync(payload)
        clearMemberDraft()
      }
      setIsMemberDialogOpen(false)
      resetMemberForm()
    } catch (err: any) {
      const details = err?.response?.data?.details
      if (details && typeof details === 'object') {
        const serverErrors: Record<string, string> = {}
        for (const [field, msg] of Object.entries(details)) {
          serverErrors[field] = String(msg)
        }
        setMemberFormErrors(serverErrors)
      }
    }
  }

  // --- Admin helpers ---
  const filteredAdmins = admins.filter(
    (a) =>
      a.adminName.toLowerCase().includes(adminSearch.toLowerCase()) ||
      a.email.toLowerCase().includes(adminSearch.toLowerCase())
  )

  const totalAdminPages = Math.ceil(filteredAdmins.length / itemsPerPage)
  const activeAdminPage = Math.max(1, Math.min(adminPage, totalAdminPages || 1))
  const adminStartIndex = (activeAdminPage - 1) * itemsPerPage
  const paginatedAdmins = filteredAdmins.slice(adminStartIndex, adminStartIndex + itemsPerPage)

  const resetAdminForm = () => {
    setAdminForm({ adminName: '', email: '', phone: '', password: '' })
    setEditingAdmin(null)
    setShowAdminPassword(false)
    setShowAdminUnsavedConfirm(false)
  }

  const handleOpenEditAdmin = (admin: Admin) => {
    setEditingAdmin(admin)
    setAdminForm({ adminName: admin.adminName, email: admin.email, phone: admin.phone, password: '' })
    setIsAdminDialogOpen(true)
  }

  const handleAdminSubmit = async () => {
    if (!adminForm.adminName || !adminForm.email || !adminForm.phone) return
    if (editingAdmin) {
      await updateAdmin.mutateAsync({
        id: editingAdmin._id,
        payload: { adminName: adminForm.adminName, email: adminForm.email, phone: adminForm.phone },
      })
    } else {
      if (!adminForm.password) return
      await createAdmin.mutateAsync(adminForm)
      clearAdminDraft()
    }
    setIsAdminDialogOpen(false)
    resetAdminForm()
  }

  return (
    <div className="flex-1 space-y-4 p-4 pt-4 sm:p-6 sm:pt-5 lg:p-8 lg:pt-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-3xl font-bold tracking-tight">Users</h2>
        <p className="text-muted-foreground">Manage members and staff admin accounts</p>
      </div>

      <Tabs defaultValue="members">
        <TabsList className="bg-muted/50 p-1 rounded-lg">
          <TabsTrigger value="members" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <IconUsers className="w-4 h-4 mr-2" />
            Members
            {!usersLoading && <Badge variant="secondary" className="ml-2 text-xs h-5 px-1.5 inline-flex items-center justify-center font-medium bg-muted/80">{users.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="admins" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <IconShieldHalf className="w-4 h-4 mr-2" />
            Staff / Admins
            {!adminsLoading && <Badge variant="secondary" className="ml-2 text-xs h-5 px-1.5 inline-flex items-center justify-center font-medium bg-muted/80">{admins.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* ─── MEMBERS TAB ─── */}
        <TabsContent value="members" className="mt-4 space-y-4">
          {/* Top Actions Row: Search + Refresh + New sale */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search username, email, phone..."
                value={memberSearch}
                onChange={(e) => {
                  setMemberSearch(e.target.value)
                  setMemberPage(1)
                }}
                className="w-full pl-8 pr-8 h-9 bg-background focus-visible:ring-1"
              />
              {memberSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setMemberSearch('')
                    setMemberPage(1)
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                  title="Clear search"
                >
                  <IconX className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-auto">
              <Button variant="outline" size="sm" onClick={() => refetchUsers()} className="h-9 px-3 text-xs">
                <IconRefresh className="w-4 h-4 mr-1.5" /> Refresh
              </Button>
              {/* A paying member comes through New sale; the bare account is the exception. */}
              <Button asChild size="sm" className="h-9 px-3 text-xs font-semibold">
                <Link href="/admin/sales/new">
                  <IconPlus className="w-4 h-4 mr-1.5" /> New sale
                </Link>
              </Button>
              <Dialog open={isMemberDialogOpen} onOpenChange={(o) => { if (!o) handleCloseMemberDialog() }}>
                <DialogTrigger asChild>
                  <Button onClick={openCreateMemberModal} variant="outline" size="sm" className="h-9 px-3 text-xs">
                    Create account without plan
                  </Button>
                </DialogTrigger>
                <DialogContent
                  onPointerDownOutside={(e) => {
                    if (isMemberFormDirty) {
                      e.preventDefault()
                      handleCloseMemberDialog()
                    }
                  }}
                  onInteractOutside={(e) => {
                    if (isMemberFormDirty) {
                      e.preventDefault()
                      handleCloseMemberDialog()
                    }
                  }}
                  onEscapeKeyDown={(e) => {
                    if (isMemberFormDirty) {
                      e.preventDefault()
                      handleCloseMemberDialog()
                    }
                  }}
                >
                  <DialogHeader>
                    <DialogTitle>{editingUser ? 'Edit Member' : 'Create Member'}</DialogTitle>
                    <DialogDescription>
                      {editingUser ? 'Update member details below.' : 'Fill in the details to add a new member.'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm font-medium">Username *</label>
                        <Input autoComplete="off" value={memberForm.username} onChange={(e) => setMemberForm({ ...memberForm, username: e.target.value })} placeholder="john_doe" />
                        {memberFormErrors.username && <p className="text-xs text-red-500 mt-1">{memberFormErrors.username}</p>}
                      </div>
                      <div>
                        <label className="text-sm font-medium">Age *</label>
                        <Input type="number" min="1" max="130" value={memberForm.age} onChange={(e) => setMemberForm({ ...memberForm, age: e.target.value })} placeholder="28" />
                        {memberFormErrors.age && <p className="text-xs text-red-500 mt-1">{memberFormErrors.age}</p>}
                      </div>
                    </div>
                    {!editingUser && (
                      <div>
                        <label className="text-sm font-medium">Email</label>
                        <Input type="email" autoComplete="off" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} placeholder="john@example.com" />
                        {memberFormErrors.email && <p className="text-xs text-red-500 mt-1">{memberFormErrors.email}</p>}
                      </div>
                    )}
                    <div>
                      <label className="text-sm font-medium">Phone {editingUser ? '' : '*'}</label>
                      <Input
                        autoComplete="off"
                        disabled={Boolean(editingUser)}
                        value={memberForm.phone}
                        onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className={editingUser ? 'bg-muted text-muted-foreground cursor-not-allowed' : undefined}
                      />
                      {editingUser && (
                        <p className="text-[11px] text-muted-foreground mt-1">
                          To change a member&apos;s phone number, open their profile page and use Amend Number.
                        </p>
                      )}
                      {memberFormErrors.phone && <p className="text-xs text-red-500 mt-1">{memberFormErrors.phone}</p>}
                    </div>
                    {!editingUser && (
                      <div>
                        <label className="text-sm font-medium">Password</label>
                        <div className="relative">
                          <Input
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={memberForm.password}
                            onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })}
                            placeholder="Min 8 chars, 1 letter, 1 number"
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                            tabIndex={-1}
                          >
                            {showPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                          </button>
                        </div>
                        {memberFormErrors.password && <p className="text-xs text-red-500 mt-1">{memberFormErrors.password}</p>}
                      </div>
                    )}
                    <div>
                      <label className="text-sm font-medium">Gender</label>
                      <Select value={memberForm.gender} onValueChange={(v) => setMemberForm({ ...memberForm, gender: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {GENDER_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {!isSingleLocation && (
                      <div>
                        <label className="text-sm font-medium">Home club</label>
                        <Select value={memberForm.homeClubId} onValueChange={(v) => setMemberForm({ ...memberForm, homeClubId: v })}>
                          <SelectTrigger><SelectValue placeholder="Choose a branch" /></SelectTrigger>
                          <SelectContent>
                            {locations.map((l) => <SelectItem key={l._id} value={l._id}>{l.name}</SelectItem>)}
                            <SelectItem value={NO_HOME_CLUB}>No home club</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground mt-1">In-person classes and offers follow this branch.</p>
                        {(memberFormErrors.homeClubId || memberFormErrors.homeLocationId) && (
                          <p className="text-xs text-red-500 mt-1">{memberFormErrors.homeClubId || memberFormErrors.homeLocationId}</p>
                        )}
                      </div>
                    )}
                    <div>
                      <label className="text-sm font-medium">Member type</label>
                      <Select value={memberForm.memberType} onValueChange={(v) => setMemberForm({ ...memberForm, memberType: v as MemberType })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="offline">{MEMBER_TYPE_LABELS.offline}</SelectItem>
                          <SelectItem value="online">{MEMBER_TYPE_LABELS.online}</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Online members can&apos;t book gym slots, in-person classes or in-person PT.
                      </p>
                      {memberFormErrors.memberType && <p className="text-xs text-red-500 mt-1">{memberFormErrors.memberType}</p>}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Health Goals (comma-separated)</label>
                      <Input value={memberForm.healthGoalsInput} onChange={(e) => setMemberForm({ ...memberForm, healthGoalsInput: e.target.value })} placeholder="Build muscle, Improve stamina" />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" onClick={handleCloseMemberDialog}>Cancel</Button>
                      <Button onClick={handleMemberSubmit} disabled={createUser.isPending || updateUser.isPending}>
                        {createUser.isPending || updateUser.isPending ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Member'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <AlertDialog open={showUnsavedConfirm} onOpenChange={setShowUnsavedConfirm}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Unsaved Changes</AlertDialogTitle>
                    <AlertDialogDescription>
                      You have unsaved changes. Do you want to leave?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setShowUnsavedConfirm(false)}>
                      Stay
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setShowUnsavedConfirm(false)
                        if (!editingUser) {
                          clearMemberDraft()
                        }
                        setIsMemberDialogOpen(false)
                        resetMemberForm()
                      }}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Leave
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          {/* Quick-Action Status Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
            <button
              type="button"
              onClick={() => handleSelectQuickPill('all')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border whitespace-nowrap cursor-pointer',
                activeQuickPill === 'all'
                  ? 'bg-foreground text-background border-foreground shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted/50'
              )}
            >
              All Members
              <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', activeQuickPill === 'all' ? 'bg-background/20 text-background' : 'bg-muted text-muted-foreground')}>
                {memberCounts.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectQuickPill('unassigned')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border whitespace-nowrap cursor-pointer',
                activeQuickPill === 'unassigned'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:border-amber-500/50 hover:text-foreground hover:bg-amber-500/5'
              )}
            >
              Needs Plan (Unassigned)
              <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', activeQuickPill === 'unassigned' ? 'bg-white/20 text-white' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400')}>
                {memberCounts.unassigned}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectQuickPill('active')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border whitespace-nowrap cursor-pointer',
                activeQuickPill === 'active'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:border-emerald-500/50 hover:text-foreground hover:bg-emerald-500/5'
              )}
            >
              Active Plan
              <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', activeQuickPill === 'active' ? 'bg-white/20 text-white' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400')}>
                {memberCounts.active}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectQuickPill('paused')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border whitespace-nowrap cursor-pointer',
                activeQuickPill === 'paused'
                  ? 'bg-yellow-600 text-white border-yellow-600 shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:border-yellow-500/50 hover:text-foreground hover:bg-yellow-500/5'
              )}
            >
              Paused Plan
              <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', activeQuickPill === 'paused' ? 'bg-white/20 text-white' : 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400')}>
                {memberCounts.paused}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectQuickPill('incomplete_onboarding')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border whitespace-nowrap cursor-pointer',
                activeQuickPill === 'incomplete_onboarding'
                  ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:border-purple-500/50 hover:text-foreground hover:bg-purple-500/5'
              )}
            >
              Pending Onboarding
              <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', activeQuickPill === 'incomplete_onboarding' ? 'bg-white/20 text-white' : 'bg-purple-500/10 text-purple-600 dark:text-purple-400')}>
                {memberCounts.incompleteOnboarding}
              </span>
            </button>
          </div>

          {/* Secondary Controls: Dropdown Filters Row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {/* Membership Dropdown */}
            <div className="w-full sm:w-48">
              <Select
                value={membershipFilter}
                onValueChange={(val: any) => {
                  setMembershipFilter(val)
                  setMemberPage(1)
                }}
              >
                <SelectTrigger className="h-8 text-xs bg-card">
                  <SelectValue placeholder="Membership Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Memberships</SelectItem>
                  <SelectItem value="unassigned">Needs Plan (Not Assigned)</SelectItem>
                  <SelectItem value="assigned_active">Active Plan</SelectItem>
                  <SelectItem value="assigned_paused">Paused Plan</SelectItem>
                  <SelectItem value="assigned_any">Any Assigned Plan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Plan Filter Dropdown */}
            <div className="w-full sm:w-48">
              <Select
                value={planFilter}
                onValueChange={(val: any) => {
                  setPlanFilter(val)
                  setMemberPage(1)
                }}
              >
                <SelectTrigger className="h-8 text-xs bg-card">
                  <SelectValue placeholder="Filter by Plan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Plans</SelectItem>
                  {availablePlanNames.map((planName) => (
                    <SelectItem key={planName} value={planName}>
                      {planName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Onboarding Filter Dropdown */}
            <div className="w-full sm:w-48">
              <Select
                value={onboardingFilter}
                onValueChange={(val: any) => {
                  setOnboardingFilter(val)
                  setMemberPage(1)
                }}
              >
                <SelectTrigger className="h-8 text-xs bg-card">
                  <SelectValue placeholder="Onboarding Stage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Onboarding Stages</SelectItem>
                  <SelectItem value="incomplete">Incomplete (Needs Action)</SelectItem>
                  <SelectItem value="not_started">Not Started</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Clear Filters Button */}
            {isAnyFilterActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <IconFilterOff className="w-3.5 h-3.5 mr-1" />
                Clear Filters
              </Button>
            )}
          </div>

          <Card className="border-border shadow-sm bg-card overflow-hidden">
            <CardHeader className="py-4 px-6 border-b border-border/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-lg font-bold text-foreground">
                    {membershipFilter === 'unassigned' ? 'Members Needing Plan' :
                     membershipFilter === 'assigned_active' ? 'Active Members' :
                     membershipFilter === 'assigned_paused' ? 'Paused Members' :
                     onboardingFilter === 'incomplete' ? 'Pending Onboarding Members' :
                     'All Members'}
                  </CardTitle>
                  <CardDescription>
                    {usersLoading
                      ? 'Loading...'
                      : isAnyFilterActive
                      ? `Showing ${filteredUsers.length} of ${users.length} members`
                      : `${users.length} members`}
                  </CardDescription>
                </div>
                {isAnyFilterActive && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground self-start sm:self-auto cursor-pointer"
                  >
                    <IconX className="w-3.5 h-3.5 mr-1" />
                    Reset filters
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {usersError && <div className="text-center py-8 text-red-500">Failed to load members. Check credentials.</div>}
              {usersLoading ? (
                <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <>
              <div className="overflow-x-auto w-full">
                <Table>
                  <TableHeader className="bg-muted/30 border-b border-border/60">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[140px] pl-6 font-semibold">Username</TableHead>
                      <TableHead className="w-[180px] font-semibold">Email</TableHead>
                      <TableHead className="hidden w-[60px] text-center font-semibold lg:table-cell">Age</TableHead>
                      <TableHead className="hidden w-[80px] font-semibold lg:table-cell">Gender</TableHead>
                      <TableHead className="hidden w-[200px] font-semibold lg:table-cell">Health Goals</TableHead>
                      <TableHead className="hidden w-[110px] font-semibold md:table-cell">Joined</TableHead>
                      <TableHead className="hidden w-[125px] font-semibold md:table-cell">Onboarding</TableHead>
                      <TableHead className="w-[130px] font-semibold">Membership</TableHead>
                      <TableHead className="hidden w-[100px] font-semibold lg:table-cell">Plan Start</TableHead>
                      <TableHead className="hidden w-[100px] font-semibold lg:table-cell">Plan Expiry</TableHead>
                      <TableHead className="w-[160px] text-right pr-6 font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center py-12">
                          {isAnyFilterActive ? (
                            <div className="flex flex-col items-center justify-center space-y-2">
                              <IconFilterOff className="w-8 h-8 text-muted-foreground/60" />
                              <p className="text-sm font-medium text-foreground">No members match your filter criteria</p>
                              <p className="text-xs text-muted-foreground">Try adjusting your search query or reset the filters.</p>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleResetFilters}
                                className="mt-2 h-8 text-xs cursor-pointer"
                              >
                                Clear all filters
                              </Button>
                            </div>
                          ) : (
                            <p className="text-muted-foreground py-8">No members found. Add your first member.</p>
                          )}
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedUsers.map((user, index) => {
                        const membership = getUserMembership(user)
                        return (
                          <TableRow key={user._id || index} className="hover:bg-muted/20 border-b border-border/40 transition-colors">
                            <TableCell className="pl-6 font-semibold text-foreground truncate max-w-[140px]">
                              <button
                                type="button"
                                className="text-left font-semibold hover:underline text-primary hover:text-primary/80 transition-colors"
                                onClick={() => {
                                  setSelectedDetailUser(user)
                                  setIsDetailDialogOpen(true)
                                }}
                                title="Click to view full health markers, assigned trainer & member details"
                              >
                                {user.username}
                              </button>
                              {user.memberType === 'online' && (
                                <span className="ml-1.5 inline-flex items-center rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 align-middle dark:bg-sky-900/40 dark:text-sky-300">
                                  Online
                                </span>
                              )}
                              {!isSingleLocation && (
                                <span className={cn('block text-[11px] font-normal truncate', user.homeClubId ? 'text-muted-foreground' : 'text-amber-600')}>
                                  {user.homeClubId ? (locationNameById.get(user.homeClubId) ?? 'Unknown branch') : 'No home club'}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground truncate max-w-[180px]" title={user.email}>{user.email}</TableCell>
                            <TableCell className="hidden text-center lg:table-cell">{user.age}</TableCell>
                            <TableCell className="hidden lg:table-cell">
                              <Badge variant="outline" className="font-semibold px-2 py-0.5 text-xs rounded-full border-border/80 text-foreground bg-background whitespace-nowrap">{user.gender}</Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              <div className="flex flex-wrap gap-1 max-w-[200px]">
                                {user.healthGoals.slice(0, 2).map((g, i) => (
                                  <Badge key={`${g}-${i}`} variant="secondary" className="text-[10px] px-1.5 py-0.5 font-medium rounded-full bg-secondary/80 text-secondary-foreground whitespace-nowrap">{g}</Badge>
                                ))}
                                {user.healthGoals.length > 2 && (
                                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 font-medium rounded-full bg-secondary/80 text-secondary-foreground whitespace-nowrap">+{user.healthGoals.length - 2}</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="hidden text-muted-foreground whitespace-nowrap md:table-cell">{formatJoinedDate(user.createdAt)}</TableCell>
                            <TableCell className="hidden py-2 md:table-cell">
                              <StatusBadge status={deriveOnboardingState(user)} size="sm" />
                            </TableCell>
                            <TableCell className="py-2">
                              {membership ? (
                                <Badge variant="secondary" className="font-semibold px-2.5 py-0.5 text-xs rounded-full bg-secondary/80 text-secondary-foreground whitespace-nowrap">{membership.planName}</Badge>
                              ) : (
                                <Badge variant="outline" className="text-muted-foreground border-dashed px-2.5 py-0.5 text-xs rounded-full bg-transparent whitespace-nowrap">Not Assigned</Badge>
                              )}
                            </TableCell>
                            <TableCell className="hidden text-muted-foreground whitespace-nowrap lg:table-cell">{formatDateOnly(membership?.startDate)}</TableCell>
                            <TableCell className="hidden text-muted-foreground whitespace-nowrap lg:table-cell">{formatDateOnly(membership?.endDate)}</TableCell>

                            <TableCell className="text-right py-2 pr-6">
                              <div className="flex justify-end items-center gap-1.5">
                                {!membership && (
                                  <Button asChild size="sm" className="h-8 px-2.5 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-sm">
                                    <Link href={`/admin/sales/new?userId=${encodeURIComponent(user._id)}`}>
                                      Sell plan
                                    </Link>
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                  onClick={() => {
                                    setSelectedDetailUser(user)
                                    setIsDetailDialogOpen(true)
                                  }}
                                  title="View Member Details & Health Markers"
                                >
                                  <IconEye className="w-4 h-4 text-primary" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                  onClick={() => handleOpenEditUser(user)}
                                  title="Edit User"
                                >
                                  <IconEdit className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                  onClick={() => { if (confirm(`Delete ${user.username}?`)) deleteUser.mutate(user._id) }}
                                  disabled={deleteUser.isPending}
                                  title="Delete User"
                                >
                                  <IconTrash className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              {totalMemberPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 pb-4 px-6 border-t">
                  <div className="text-sm text-muted-foreground">
                    Showing {memberStartIndex + 1} to {Math.min(memberStartIndex + itemsPerPage, filteredUsers.length)} of {filteredUsers.length} members
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-3"
                      onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                      disabled={activeMemberPage === 1}
                    >
                      Previous
                    </Button>
                    {Array.from({ length: totalMemberPages }, (_, i) => i + 1).map((page) => (
                      <Button
                        key={page}
                        variant={activeMemberPage === page ? 'default' : 'outline'}
                        size="sm"
                        className="w-9 h-9 p-0 font-medium"
                        onClick={() => setMemberPage(page)}
                      >
                        {page}
                      </Button>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-3"
                      onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))}
                      disabled={activeMemberPage === totalMemberPages}
                    >
                      Next page
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="admins" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              placeholder="Search by name or email..."
              value={adminSearch}
              onChange={(e) => {
                setAdminSearch(e.target.value)
                setAdminPage(1)
              }}
              className="w-full sm:max-w-sm h-9 bg-background focus-visible:ring-1"
            />
            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="sm" onClick={() => refetchAdmins()} className="h-9 px-3 text-xs">
                <IconRefresh className="w-4 h-4 mr-1.5" /> Refresh
              </Button>
              <Dialog open={isAdminDialogOpen} onOpenChange={(o) => { if (!o) handleCloseAdminDialog() }}>
                <DialogTrigger asChild>
                  <Button onClick={openCreateAdminModal} size="sm" className="h-9 px-3 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90">
                    <IconPlus className="w-4 h-4 mr-1.5" /> Add Admin
                  </Button>
                </DialogTrigger>
                <DialogContent
                  onPointerDownOutside={(e) => {
                    if (isAdminFormDirty) {
                      e.preventDefault()
                      handleCloseAdminDialog()
                    }
                  }}
                  onInteractOutside={(e) => {
                    if (isAdminFormDirty) {
                      e.preventDefault()
                      handleCloseAdminDialog()
                    }
                  }}
                  onEscapeKeyDown={(e) => {
                    if (isAdminFormDirty) {
                      e.preventDefault()
                      handleCloseAdminDialog()
                    }
                  }}
                >
                  <DialogHeader>
                    <DialogTitle>{editingAdmin ? 'Edit Admin' : 'Create Admin'}</DialogTitle>
                    <DialogDescription>
                      {editingAdmin ? 'Update admin details below.' : 'Fill in the details to add a new admin.'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 pt-2">
                    <div>
                      <label className="text-sm font-medium">Full Name *</label>
                      <Input value={adminForm.adminName} onChange={(e) => setAdminForm({ ...adminForm, adminName: e.target.value })} placeholder="Alice Manager" />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Email *</label>
                      <Input type="email" autoComplete="off" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} placeholder="alice@fitflix.com" />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Phone *</label>
                      <Input autoComplete="off" value={adminForm.phone} onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })} placeholder="+1234567890" />
                    </div>
                    {!editingAdmin && (
                      <div>
                        <label className="text-sm font-medium">Password *</label>
                        <div className="relative">
                          <Input
                            type={showAdminPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={adminForm.password}
                            onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword(!showAdminPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                            tabIndex={-1}
                          >
                            {showAdminPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" onClick={handleCloseAdminDialog}>Cancel</Button>
                      <Button onClick={handleAdminSubmit} disabled={createAdmin.isPending || updateAdmin.isPending}>
                        {createAdmin.isPending || updateAdmin.isPending ? 'Saving...' : editingAdmin ? 'Save Changes' : 'Create Admin'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <AlertDialog open={showAdminUnsavedConfirm} onOpenChange={setShowAdminUnsavedConfirm}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Unsaved Changes</AlertDialogTitle>
                    <AlertDialogDescription>
                      You have unsaved changes. Do you want to leave?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setShowAdminUnsavedConfirm(false)}>
                      Stay
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setShowAdminUnsavedConfirm(false)
                        if (!editingAdmin) {
                          clearAdminDraft()
                        }
                        setIsAdminDialogOpen(false)
                        resetAdminForm()
                      }}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Leave
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <Card className="border-border shadow-sm bg-card overflow-hidden">
            <CardHeader className="py-4 px-6 border-b border-border/60">
              <CardTitle className="text-lg font-bold text-foreground">Staff Admins</CardTitle>
              <CardDescription>{adminsLoading ? 'Loading...' : `${filteredAdmins.length} admins`}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {adminsError && <div className="text-center py-8 text-red-500">Failed to load admins.</div>}
              {adminsLoading ? (
                <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : (
                <>
                  <div className="overflow-x-auto w-full">
                    <Table>
                      <TableHeader className="bg-muted/30 border-b border-border/60">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-[200px] pl-6 font-semibold">Name</TableHead>
                          <TableHead className="w-[250px] font-semibold">Email</TableHead>
                          <TableHead className="w-[150px] font-semibold">Phone</TableHead>
                          <TableHead className="w-[150px] font-semibold">Created</TableHead>
                          <TableHead className="text-right pr-6 w-[120px] font-semibold">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAdmins.length === 0 ? (
                          <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No admins found</TableCell></TableRow>
                        ) : (
                          paginatedAdmins.map((admin, index) => (
                            <TableRow key={admin._id || index} className="hover:bg-muted/20 border-b border-border/40 transition-colors">
                              <TableCell className="pl-6 font-semibold text-foreground">{admin.adminName}</TableCell>
                              <TableCell className="text-muted-foreground">{admin.email}</TableCell>
                              <TableCell>{admin.phone}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{formatJoinedDate(admin.createdAt)}</TableCell>
                              <TableCell className="text-right py-2 pr-6">
                                <div className="flex justify-end items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                    onClick={() => handleOpenEditAdmin(admin)}
                                    title="Edit Admin"
                                  >
                                    <IconEdit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                    onClick={() => { if (confirm('Delete this admin?')) deleteAdmin.mutate(admin._id) }}
                                    disabled={deleteAdmin.isPending}
                                    title="Delete Admin"
                                  >
                                    <IconTrash className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  {totalAdminPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 pb-4 px-6 border-t">
                      <div className="text-sm text-muted-foreground">
                        Showing {adminStartIndex + 1} to {Math.min(adminStartIndex + itemsPerPage, filteredAdmins.length)} of {filteredAdmins.length} admins
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 px-3"
                          onClick={() => setAdminPage((p) => Math.max(1, p - 1))}
                          disabled={activeAdminPage === 1}
                        >
                          Previous
                        </Button>
                        {Array.from({ length: totalAdminPages }, (_, i) => i + 1).map((page) => (
                          <Button
                            key={page}
                            variant={activeAdminPage === page ? 'default' : 'outline'}
                            size="sm"
                            className="w-9 h-9 p-0 font-medium"
                            onClick={() => setAdminPage(page)}
                          >
                            {page}
                          </Button>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 px-3"
                          onClick={() => setAdminPage((p) => Math.min(totalAdminPages, p + 1))}
                          disabled={activeAdminPage === totalAdminPages}
                        >
                          Next page
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <UserDetailsDialog
        user={selectedDetailUser}
        membership={selectedDetailUser ? getUserMembership(selectedDetailUser) : null}
        open={isDetailDialogOpen}
        onOpenChange={setIsDetailDialogOpen}
      />
    </div>
  )
}
