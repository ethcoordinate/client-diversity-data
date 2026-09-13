// Inline stroked icons, 24x24 grid. Inline rather than an icon package so the site ships no extra
// runtime and no network request, and never an emoji standing in for an icon.
import type { SVGProps } from 'react'

const base = (p: SVGProps<SVGSVGElement>) => ({
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
  strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, ...p,
})

export const IconGauge = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /><path d="m13.4 10.6 3.9-3.9" /><path d="M3.3 17A9 9 0 1 1 20.7 17" /></svg>
export const IconUsers = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" /><circle cx="10" cy="8" r="3.2" /><path d="M20 19v-1.5a3.5 3.5 0 0 0-2.6-3.4" /><path d="M15.5 5.2a3.2 3.2 0 0 1 0 5.6" /></svg>
export const IconBox = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M20.5 7.8 12 3 3.5 7.8v8.4L12 21l8.5-4.8Z" /><path d="M3.7 7.7 12 12.4l8.3-4.7" /><path d="M12 21v-8.6" /></svg>
export const IconFlask = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 3h4" /><path d="M10.5 3v6.2L5.3 18a2 2 0 0 0 1.7 3h10a2 2 0 0 0 1.7-3l-5.2-8.8V3" /><path d="M7.4 14.5h9.2" /></svg>
export const IconDoc = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /><path d="M9 13h6" /><path d="M9 17h4" /></svg>
export const IconSend = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M21 3 10.5 13.5" /><path d="M21 3 14.5 21l-4-7.5L3 9.5Z" /></svg>
export const IconHelp = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 2.4-2.4 2.4" /><path d="M12 17h.01" /></svg>
export const IconChevron = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="m6 9 6 6 6-6" /></svg>
export const IconSearch = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
export const IconClose = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
export const IconMenu = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></svg>
export const IconExternal = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M14 4h6v6" /><path d="M11 13 19.5 4.5" /><path d="M19 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg>
export const IconGithub = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M9 19c-4.5 1.4-4.5-2.3-6-3m12 5v-3.6a3 3 0 0 0-.9-2.4c2.9-.3 6-1.5 6-6.6a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5S17.4 1 15 2.6a12.4 12.4 0 0 0-6 0C6.6 1 5.4 1.4 5.4 1.4a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.9 8.4c0 5 3.1 6.3 6 6.6a3 3 0 0 0-.9 2.4V21" /></svg>
export const IconSliders = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 6h10" /><path d="M18 6h2" /><path d="M4 12h4" /><path d="M12 12h8" /><path d="M4 18h10" /><path d="M18 18h2" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="16" cy="18" r="2" /></svg>
export const IconAlert = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 8v5" /><path d="M12 16.5h.01" /><path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20.4h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
export const IconCross = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>
export const IconPause = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M10 9v6" /><path d="M14 9v6" /></svg>
export const IconCheck = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m8.5 12.2 2.4 2.4 4.6-4.8" /></svg>
export const IconLock = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.2a4 4 0 0 1 8 0v3.3" /></svg>
export const IconGlobe = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3.2 9h17.6" /><path d="M3.2 15h17.6" /><path d="M12 3a14 14 0 0 1 0 18" /><path d="M12 3a14 14 0 0 0 0 18" /></svg>
export const IconLogo = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...p}>
    <rect width="32" height="32" fill="var(--brand)" />
    <path d="M16 6.5 9 16l7 4 7-4-7-9.5Z" fill="var(--brand-ink)" opacity=".92" />
    <path d="m9 18.2 7 4 7-4-7 7.3-7-7.3Z" fill="var(--brand-ink)" opacity=".55" />
  </svg>
)
