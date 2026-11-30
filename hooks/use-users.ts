import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  userService,
  User,
  CreateUserPayload,
  UpdateUserPayload,
  OnboardUserPayload,
  ChangePasswordPayload,
  AmendPhonePayload,
} from '@/lib/services/user.service'
import { queryKeys } from '@/lib/query-keys'
import { toast } from 'sonner'

function extractApiError(err: any, fallback: string): string {
  const msg = err?.response?.data?.message
  if (Array.isArray(msg)) return msg.join('; ')
  if (typeof msg === 'string') return msg
  return err?.response?.data?.error || fallback
}

export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users.all(),
    queryFn: userService.getAll,
    select: (data) => data.users,
    staleTime: 0, // user list must always be fresh (memberships, roles can change)
  })
}

export function useUser(id: string) {
  return useQuery({
    queryKey: queryKeys.users.detail(id),
    queryFn: () => userService.getById(id),
    select: (data: any): User | undefined => {
      if (!data) return undefined
      return data.user !== undefined ? data.user : data
    },
    enabled: !!id,
    staleTime: 0, // individual user profile must always be fresh
  })
}

export function useMe() {
  return useQuery({
    queryKey: ['users', 'me'] as const,
    queryFn: userService.getMe,
    select: (data) => data.user,
    staleTime: 0, // current user's own profile — never serve stale auth data
  })
}

export function useMyReports() {
  return useQuery({
    queryKey: ['users', 'me', 'reports'] as const,
    queryFn: userService.getMyReports,
    select: (data) => data.reports,
  })
}

// Staff-facing read of a member's ActiveX body-composition scans, for the
// onboarding/member-profile card. Replaces the dead useMyHpodMetrics, which
// called a pre-ActiveX endpoint the backend stopped serving.
export function useUserBcaMetrics(userId: string) {
  return useQuery({
    queryKey: queryKeys.users.bcaMetrics(userId),
    queryFn: () => userService.getUserBcaMetrics(userId),
    select: (data) => data.history,
    enabled: !!userId,
  })
}

export function useUserReports(userId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.reports(userId),
    queryFn: () => userService.getUserReports(userId),
    select: (data) => data.reports,
    enabled: !!userId && enabled,
  })
}

export function useUploadDnaReport(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      file,
      reportName,
      onProgress,
    }: {
      file: File
      reportName: string
      onProgress?: (fraction: number) => void
    }) => userService.uploadDnaReport(userId, { file, reportName }, onProgress),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.users.reports(userId) })
      toast.success('DNA report uploaded')
    },
    onError: (err: any) => toast.error(extractApiError(err, 'Failed to upload DNA report')),
  })
}

export function useDeleteDnaReport(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reportId: string) => userService.deleteDnaReport(userId, reportId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.users.reports(userId) })
      toast.success('DNA report deleted')
    },
    onError: (err: any) => toast.error(extractApiError(err, 'Failed to delete DNA report')),
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateUserPayload) => userService.create(payload),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: queryKeys.users.all() })
      toast.success(data.message || 'User created successfully')
    },
    onError: (err: any) => {
      // TODO(debug): remove after member-create flow verified
      if (process.env.NEXT_PUBLIC_DEBUG_AUTH) {
        console.debug('[useCreateUser] backend error', err?.response?.status, err?.response?.data)
      }
      const data = err?.response?.data
      const details = data?.details
      if (details && typeof details === 'object') {
        const messages = Object.entries(details)
          .filter(([field]) => field !== 'debug')
          .map(([field, msg]) => `${field}: ${msg}`)
          .join(', ')
        toast.error(messages || data?.error || 'Failed to create user')
      } else {
        toast.error(data?.error || data?.message || 'Failed to create user')
      }
    },
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateUserPayload }) =>
      userService.update(id, payload),
    onSuccess: (data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.users.all() })
      const targetId = data?.user?.id || (data?.user as any)?._id || variables?.id
      if (targetId) {
        qc.invalidateQueries({ queryKey: queryKeys.users.detail(targetId) })
      }
      toast.success(data.message || 'User updated successfully')
    },
    onError: (err: any) => {
      toast.error(extractApiError(err, 'Failed to update user'))
    },
  })
}

export function useOnboardUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: OnboardUserPayload }) =>
      userService.onboard(id, payload),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: queryKeys.users.all() })
      qc.invalidateQueries({ queryKey: queryKeys.users.detail(data.user._id) })
      toast.success(data.message || 'User onboarded successfully')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to onboard user')
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) =>
      userService.changePassword(payload),
    onSuccess: (data) => {
      toast.success(data.message || 'Password updated successfully')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to change password')
    },
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => userService.delete(id),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: queryKeys.users.all() })
      toast.success(data.message || 'User deleted successfully')
    },
    onError: (err: any) => {
      toast.error(extractApiError(err, 'Failed to delete user'))
    },
  })
}

export function useAdminUserStepUp() {
  return useMutation({
    mutationFn: (password: string) => userService.stepUpAdmin(password),
  })
}

export function useAmendUserPhone(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      payload,
      stepUpToken,
    }: {
      payload: AmendPhonePayload
      stepUpToken: string
    }) => userService.amendPhone(userId, payload, stepUpToken),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: queryKeys.users.all() })
      qc.invalidateQueries({ queryKey: queryKeys.users.detail(userId) })
      qc.invalidateQueries({ queryKey: queryKeys.users.phoneHistory(userId) })
      toast.success(
        data.message ||
          'Mobile number updated. Ask the member to log out and sign in again with the new number via OTP.',
      )
    },
    onError: (err: any) => {
      toast.error(extractApiError(err, 'Failed to amend mobile number'))
    },
  })
}

export function useUserPhoneHistory(userId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.phoneHistory(userId),
    queryFn: () => userService.getPhoneHistory(userId),
    select: (data) => data.history,
    enabled: !!userId && enabled,
  })
}
