import { useAuth } from '@/hooks/use-auth'
import { isBackendAdmin } from '@/lib/rbac'
import { useQuery } from '@tanstack/react-query'
import { trainerService } from '@/lib/services/trainer.service'
import { queryKeys } from '@/lib/query-keys'

/**
 * Members assigned to the signed-in trainer. GET /trainers/me/members is
 * allowed for trainers and admins only; disabled for every other role.
 */
export function useMyMembers() {
  const { user } = useAuth()
  const role = user?.role
  return useQuery({
    enabled: role === 'trainer' || isBackendAdmin(role),
    queryKey: queryKeys.trainers.myMembers(),
    queryFn: async () => {
      const res = await trainerService.getMyMembers()
      return res.members ?? []
    },
  })
}

export function useMyMember(userId: string) {
  return useQuery({
    queryKey: ['trainers', 'me', 'members', userId],
    queryFn: async () => {
      const res = await trainerService.getMyMemberById(userId)
      return res.member
    },
    enabled: !!userId,
  })
}
