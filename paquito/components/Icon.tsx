import type { SVGProps } from 'react';

type Name = 'instagram' | 'tiktok' | 'facebook' | 'whatsapp' | 'arrow' | 'menu' | 'close' | 'chevron-left' | 'chevron-right' | 'nfc' | 'play';

const PATHS: Record<Name, React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
    </>
  ),
  tiktok: (
    <path
      fill="currentColor"
      d="M16.6 3c.4 2.3 1.9 3.9 4.2 4.1v3.2c-1.6 0-3-.5-4.2-1.3v6.2c0 3.4-2.6 5.8-5.9 5.8A5.8 5.8 0 0 1 4.9 15c0-3.5 3-6.1 6.6-5.7v3.3c-1.6-.4-3.3.7-3.3 2.4 0 1.4 1.1 2.5 2.5 2.5 1.6 0 2.6-1.1 2.6-2.9V3h3.3Z"
    />
  ),
  facebook: (
    <path
      fill="currentColor"
      d="M13.6 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.5 1.5-1.5h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.3H8.2v3h2.5V21h2.9Z"
    />
  ),
  whatsapp: (
    <>
      <path fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" d="M4.2 19.8l1.1-3.9A8.4 8.4 0 1 1 8.4 19l-4.2.8Z" />
      <path
        fill="currentColor"
        d="M9.3 7.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.6 1 1.4 1.8 2.5 2.3.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.4 0 .5-.2 1.1-.6 1.4-.5.4-1.2.6-1.9.5-1.5-.3-2.9-1.1-4-2.2-1-1-1.8-2.2-2-3.6-.1-.8.2-1.5.7-2.1Z"
      />
    </>
  ),
  arrow: <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="M5 12h13m-5-6 6 6-6 6" />,
  menu: <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M4 7h16M4 12h16M4 17h10" />,
  close: <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="m6 6 12 12M18 6 6 18" />,
  'chevron-left': <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m15 5-7 7 7 7" />,
  play: <path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />,
  'chevron-right': <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />,
  nfc: (
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      d="M8 8.5a5 5 0 0 1 0 7M11.5 6a8.5 8.5 0 0 1 0 12M15 3.5a12 12 0 0 1 0 17M4.5 11a1.5 1.5 0 0 1 0 2"
    />
  ),
};

export function Icon({ name, size = 22, ...rest }: { name: Name; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...rest}>
      {PATHS[name]}
    </svg>
  );
}
