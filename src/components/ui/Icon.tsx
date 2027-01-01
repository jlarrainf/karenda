import type { ReactNode } from 'react'

const iconPaths = {
  alert: (
    <>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 10v4.2M12 17h.01" />
    </>
  ),
  archive: (
    <>
      <rect height="4.5" rx="1.2" width="18" x="3" y="4" />
      <path d="M5 8.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5M10 12.5h4" />
    </>
  ),
  arrowLeft: <path d="M19 12H5m6-6-6 6 6 6" />,
  arrowUpRight: <path d="M7 17 17 7M9 7h8v8" />,
  assistant: (
    <>
      <path d="M12 3.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5Z" />
      <path d="M19 16.5v4M17 18.5h4" />
    </>
  ),
  calendar: (
    <>
      <rect height="15.5" rx="3" width="17" x="3.5" y="5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" strokeWidth="2.4" />
    </>
  ),
  canvas: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7h.01M17 12h.01M12 17h.01M7 12h.01" strokeWidth="2.8" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  close: <path d="m6.5 6.5 11 11m0-11-11 11" />,
  copy: (
    <>
      <rect height="11.5" rx="2.5" width="11.5" x="9" y="9" />
      <path d="M15 6V5.5A2.5 2.5 0 0 0 12.5 3h-7A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15H6" />
    </>
  ),
  device: (
    <>
      <rect height="18" rx="2.5" width="13" x="5.5" y="3" />
      <path d="M8.5 6.5h7v8h-7zM11 17.7h2" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4.2L19.3 8.9a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8V20Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  filter: (
    <>
      <path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20" />
      <circle cx="15" cy="7.5" r="2.5" />
      <circle cx="9" cy="16.5" r="2.5" />
    </>
  ),
  group: (
    <>
      <path d="M4 4h7l9 9-7 7-9-9V4Z" />
      <path d="M8 8h.01" strokeWidth="2.6" />
    </>
  ),
  habit: (
    <>
      <rect height="17" rx="4.5" width="17" x="3.5" y="3.5" />
      <path d="m8 12.3 2.8 2.8L16.3 9.5" />
    </>
  ),
  link: (
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  ),
  list: <path d="M8.5 6h11.5M8.5 12h11.5M8.5 18h11.5M4 6h.01M4 12h.01M4 18h.01" />,
  logOut: (
    <path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M9.5 12H19" />
  ),
  mapPin: (
    <>
      <path d="M12 21c4.5-4.3 6.8-7.8 6.8-10.7a6.8 6.8 0 1 0-13.6 0C5.2 13.2 7.5 16.7 12 21Z" />
      <circle cx="12" cy="10.3" r="2.3" />
    </>
  ),
  minus: <path d="M6 12h12" />,
  more: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="2.8" />,
  note: (
    <>
      <path d="M6.5 3.5h8L19.5 8.5v9.5a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18V6a2.5 2.5 0 0 1 2.5-2.5Z" />
      <path d="M14 3.5V9h5.5M8 13h7M8 16.5h4.5" />
    </>
  ),
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  phone: (
    <>
      <rect height="18" rx="3" width="11" x="6.5" y="3" />
      <path d="M11 17.7h2" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: (
    <path d="M19.5 11.5A7.5 7.5 0 0 0 6 7.3L4 9.5M4 4.5v5h5M4.5 12.5A7.5 7.5 0 0 0 18 16.7l2-2.2M20 19.5v-5h-5" />
  ),
  repeat: (
    <path d="M17 3.5 20.5 7 17 10.5M20.5 7H8a4 4 0 0 0-4 4v.5M7 20.5 3.5 17 7 13.5M3.5 17H16a4 4 0 0 0 4-4v-.5" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  skip: <path d="M5 6v12l8-6-8-6ZM18 6v12" />,
  subject: (
    <>
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15.5H7.5A2.5 2.5 0 0 0 5 21V5.5Z" />
      <path d="M5 21h14v-2.5M9 7.5h6M9 11h4" />
    </>
  ),
  text: <path d="M4.5 6.5h15M4.5 11h15M4.5 15.5h9" />,
  trash: (
    <path d="M4.5 6.5h15M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M6.5 6.5l.8 11.7a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-11.7M10 10.5v5.5M14 10.5v5.5" />
  ),
  undo: <path d="M8.5 14 4 9.5 8.5 5M4 9.5h10a6 6 0 0 1 0 12h-3" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof iconPaths

interface IconProps {
  className?: string
  name: IconName
}

export function Icon({ className = '', name }: IconProps) {
  const sizeClassName = /(^|\s)size-/.test(className) ? '' : 'size-5'

  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${sizeClassName} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {iconPaths[name]}
    </svg>
  )
}
