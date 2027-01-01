import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toAppError } from '../../../services/errors.ts'
import {
  getPhoneCalendarSyncStatus,
  requestPhoneCalendarPermission,
  setPhoneCalendarSyncEnabled,
  syncPhoneCalendar,
  type PhoneCalendarSyncStatus,
} from '../../../services/phoneCalendarSyncService.ts'
import { useCalendarStore } from '../../../stores/calendarStore.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'

interface SyncFeedback {
  kind: 'error' | 'success'
  message: string
}

export interface PhoneCalendarSync {
  connect: () => Promise<void>
  feedback: SyncFeedback | null
  isConnecting: boolean
  isSyncing: boolean
  pause: () => Promise<void>
  status: PhoneCalendarSyncStatus | null
  syncNow: () => Promise<void>
}

function createUnavailableStatus(): PhoneCalendarSyncStatus {
  return {
    available: false,
    enabled: false,
    lastSyncedAt: null,
    eventCount: 0,
    calendarCount: 0,
  }
}

/** Keeps the Android copy current while Karenda is open. */
export function usePhoneCalendarSync(): PhoneCalendarSync {
  const events = useCalendarStore((state) => state.events)
  const eventMutationVersion = useCalendarStore((state) => state.eventMutationVersion)
  const calendarIsLoaded = useCalendarStore((state) => state.isLoaded)
  const subjects = useCatalogStore((state) => state.subjects)
  const personalGroups = useCatalogStore((state) => state.personalGroups)
  const catalogIsLoaded = useCatalogStore((state) => state.isLoaded)
  const [status, setStatus] = useState<PhoneCalendarSyncStatus | null>(null)
  const [feedback, setFeedback] = useState<SyncFeedback | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const syncLock = useRef(false)
  const syncPending = useRef(false)
  const lastAutomaticFingerprint = useRef<string | null>(null)
  const runSyncRef = useRef<(showSuccess: boolean) => Promise<void>>(
    async () => undefined,
  )

  const dataFingerprint = useMemo(
    () =>
      JSON.stringify({
        eventMutationVersion,
        events: events.map((event) => [event.id, event.updatedAt]),
        subjects: subjects.map((subject) => [subject.id, subject.updatedAt]),
        personalGroups: personalGroups.map((group) => [group.id, group.updatedAt]),
      }),
    [eventMutationVersion, events, personalGroups, subjects],
  )

  const runSync = useCallback(async (showSuccess: boolean) => {
    if (syncLock.current) {
      syncPending.current = true
      return
    }
    syncLock.current = true
    setIsSyncing(true)
    setFeedback(null)

    try {
      const nextStatus = await syncPhoneCalendar()
      setStatus(nextStatus)
      if (showSuccess) {
        setFeedback({
          kind: 'success',
          message: `Se sincronizaron ${nextStatus.eventCount} eventos en ${nextStatus.calendarCount} calendarios.`,
        })
      }
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: toAppError(error, 'No se pudo sincronizar el calendario del teléfono.')
          .message,
      })
    } finally {
      syncLock.current = false
      setIsSyncing(false)
      if (syncPending.current) {
        syncPending.current = false
        window.setTimeout(() => {
          void runSyncRef.current(false)
        }, 0)
      }
    }
  }, [])

  useEffect(() => {
    runSyncRef.current = runSync
  }, [runSync])

  useEffect(() => {
    let isMounted = true
    void getPhoneCalendarSyncStatus()
      .then((nextStatus) => {
        if (isMounted) setStatus(nextStatus)
      })
      .catch((error: unknown) => {
        if (!isMounted) return
        setStatus(createUnavailableStatus())
        setFeedback({
          kind: 'error',
          message: toAppError(error, 'No se pudo revisar el calendario del teléfono.')
            .message,
        })
      })

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (
      !status?.available ||
      !status.enabled ||
      !calendarIsLoaded ||
      !catalogIsLoaded ||
      lastAutomaticFingerprint.current === dataFingerprint
    ) {
      return
    }

    lastAutomaticFingerprint.current = dataFingerprint
    void runSync(false)
  }, [
    calendarIsLoaded,
    catalogIsLoaded,
    dataFingerprint,
    runSync,
    status?.available,
    status?.enabled,
  ])

  useEffect(() => {
    if (!status?.available || !status.enabled) return

    const interval = window.setInterval(
      () => {
        void runSyncRef.current(false)
      },
      15 * 60 * 1000,
    )
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runSyncRef.current(false)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [status?.available, status?.enabled])

  const connect = async () => {
    setIsConnecting(true)
    setFeedback(null)
    try {
      const permissionGranted = await requestPhoneCalendarPermission()
      if (!permissionGranted) {
        setFeedback({
          kind: 'error',
          message:
            'No se concedió el permiso. Actívalo en Ajustes > Aplicaciones > Karenda > Permisos > Calendario y vuelve a conectar.',
        })
        return
      }

      await setPhoneCalendarSyncEnabled(true)
      lastAutomaticFingerprint.current = dataFingerprint
      setStatus((current) => ({
        ...(current ?? createUnavailableStatus()),
        available: true,
        enabled: true,
      }))
      await runSync(true)
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: toAppError(error, 'No se pudo conectar el calendario del teléfono.')
          .message,
      })
    } finally {
      setIsConnecting(false)
    }
  }

  const pause = async () => {
    try {
      await setPhoneCalendarSyncEnabled(false)
      setStatus((current) => (current ? { ...current, enabled: false } : current))
      setFeedback({
        kind: 'success',
        message:
          'La sincronización quedó pausada. Las copias que ya están en el teléfono se conservarán.',
      })
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: toAppError(error, 'No se pudo pausar la sincronización.').message,
      })
    }
  }

  return {
    connect,
    feedback,
    isConnecting,
    isSyncing,
    pause,
    status,
    syncNow: () => runSync(true),
  }
}
