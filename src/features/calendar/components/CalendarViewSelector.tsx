import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx'
import type { CalendarView } from '../../../stores/calendarStore.ts'

interface CalendarViewSelectorProps {
  onChange: (view: CalendarView) => void
  stretch?: boolean
  value: CalendarView
}

const viewOptions: { label: string; value: CalendarView }[] = [
  { label: 'Mes', value: 'month' },
  { label: 'Semana', value: 'week' },
  { label: 'Día', value: 'day' },
  { label: 'Agenda', value: 'agenda' },
]

export function CalendarViewSelector({
  onChange,
  stretch,
  value,
}: CalendarViewSelectorProps) {
  return (
    <SegmentedControl
      label="Selector de vista"
      onChange={onChange}
      options={viewOptions}
      stretch={stretch}
      value={value}
    />
  )
}
