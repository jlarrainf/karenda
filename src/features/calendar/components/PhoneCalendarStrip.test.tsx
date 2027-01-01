import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PhoneCalendarStrip } from './PhoneCalendarStrip.tsx'

const serviceMock = vi.hoisted(() => ({
  getPhoneCalendarSyncStatus: vi.fn(),
  requestPhoneCalendarPermission: vi.fn(),
  setPhoneCalendarSyncEnabled: vi.fn(),
  syncPhoneCalendar: vi.fn(),
}))

vi.mock('../../../services/phoneCalendarSyncService.ts', () => serviceMock)

const status = {
  available: true,
  calendarCount: 0,
  enabled: false,
  eventCount: 0,
  lastSyncedAt: null,
}

describe('PhoneCalendarStrip', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('takes no space on the web, where the phone calendar is unavailable', async () => {
    serviceMock.getPhoneCalendarSyncStatus.mockResolvedValue({
      ...status,
      available: false,
    })
    const { container } = render(<PhoneCalendarStrip />)

    await waitFor(() =>
      expect(serviceMock.getPhoneCalendarSyncStatus).toHaveBeenCalled(),
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('offers to connect inside the Android app', async () => {
    serviceMock.getPhoneCalendarSyncStatus.mockResolvedValue(status)
    render(<PhoneCalendarStrip />)

    expect(
      await screen.findByRole('button', { name: 'Conectar calendario del teléfono' }),
    ).toBeEnabled()
  })
})
