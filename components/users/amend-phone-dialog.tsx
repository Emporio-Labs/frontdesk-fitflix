'use client'

import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { IconPhone, IconShieldLock } from '@tabler/icons-react'
import type { User } from '@/lib/services/user.service'
import { useAdminUserStepUp, useAmendUserPhone } from '@/hooks/use-users'

const INDIAN_MOBILE_RE = /^(?:\+91|91|0)?[6-9]\d{9}$/

interface AmendPhoneDialogProps {
  user: User
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: React.ReactNode
}

export function AmendPhoneDialog({
  user,
  open: controlledOpen,
  onOpenChange,
  trigger,
}: AmendPhoneDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : internalOpen

  const userId = user.id || user._id

  const [newPhone, setNewPhone] = useState('')
  const [reason, setReason] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const stepUp = useAdminUserStepUp()
  const amendPhone = useAmendUserPhone(userId)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen)
    }
    onOpenChange?.(nextOpen)
  }

  useEffect(() => {
    if (open) {
      setNewPhone('')
      setReason('')
      setPassword('')
      setErrors({})
    }
  }, [open])

  const validate = (): { cleanPhone: string } | null => {
    const errs: Record<string, string> = {}
    const cleanPhone = newPhone.replace(/[\s\-()]/g, '')

    if (!cleanPhone) {
      errs.phone = 'New mobile number is required'
    } else if (!INDIAN_MOBILE_RE.test(cleanPhone)) {
      errs.phone = 'Enter a valid Indian mobile number (e.g. +91 98765 43210 or 9876543210)'
    } else {
      const currentLast10 = (user.phone || '').replace(/\D/g, '').slice(-10)
      const nextLast10 = cleanPhone.replace(/\D/g, '').slice(-10)
      if (currentLast10 && nextLast10 === currentLast10) {
        errs.phone = 'New mobile number must differ from the current number'
      }
    }

    if (reason.trim().length < 5) {
      errs.reason = 'Provide a verification note (at least 5 characters)'
    }

    if (!password) {
      errs.password = 'Admin password confirmation is required'
    }

    setErrors(errs)
    if (Object.keys(errs).length > 0) return null
    return { cleanPhone }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const valid = validate()
    if (!valid) return

    let stepUpToken: string
    try {
      const res = await stepUp.mutateAsync(password)
      stepUpToken = res.stepUpToken
    } catch (err: any) {
      setErrors({
        password: err?.response?.data?.error || 'Invalid admin password',
      })
      return
    }

    try {
      await amendPhone.mutateAsync({
        payload: {
          phone: valid.cleanPhone,
          reason: reason.trim(),
        },
        stepUpToken,
      })
      handleOpenChange(false)
    } catch (err: any) {
      const data = err?.response?.data
      const nextErrors: Record<string, string> = {}
      if (data?.details && typeof data.details === 'object') {
        for (const [k, v] of Object.entries(data.details)) {
          nextErrors[k] = String(v)
        }
      } else if (data?.error) {
        nextErrors.phone = String(data.error)
      }
      setErrors(nextErrors)
    }
  }

  const isSubmitting = stepUp.isPending || amendPhone.isPending

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm" className="h-7 px-2 text-xs">
            <IconPhone className="w-3.5 h-3.5 mr-1" />
            Amend Number
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconShieldLock className="w-5 h-5 text-amber-600" />
            Amend Mobile Number
          </DialogTitle>
          <DialogDescription>
            Update the registered mobile number for <strong>{user.username}</strong>.
            This detaches the old SIM login, invalidates active app sessions, and keeps
            all memberships, bookings, and invoices intact.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="amend-current-phone">Current Registered Number</Label>
            <Input
              id="amend-current-phone"
              disabled
              value={user.phone || 'Not set'}
              className="bg-muted text-muted-foreground cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="amend-new-phone">New Mobile Number *</Label>
            <Input
              id="amend-new-phone"
              autoComplete="off"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="9876543210 or +91 98765 43210"
            />
            {errors.phone && (
              <p className="text-xs text-destructive">{errors.phone}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="amend-reason">Identity Verification Reason *</Label>
            <Textarea
              id="amend-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customer lost access to old SIM; verified government ID at front desk"
            />
            {errors.reason && (
              <p className="text-xs text-destructive">{errors.reason}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="amend-admin-password">Confirm Admin Password *</Label>
            <Input
              id="amend-admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Re-enter your admin password"
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password}</p>
            )}
          </div>

          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
            After saving, ask the member to log out (if signed in) and log back in with the new number via OTP.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Confirm & Amend Number'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
