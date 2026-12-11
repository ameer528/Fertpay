'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/send', label: 'Send', d: 'M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z' },
  { href: '/history', label: 'History', d: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2' },
  { href: '/recipients', label: 'People', d: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  { href: '/help', label: 'Help', d: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01' },
  { href: '/settings', label: 'Settings', d: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6' },
];

export default function BottomNav() {
  const path = usePathname() || '';
  if (path === '/send') return null;
  return (
    <div className="bottomnav">
      {ITEMS.map((it) => (
        <Link key={it.href} href={it.href} className={path.startsWith(it.href) ? 'on' : ''}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={it.d} />
          </svg>
          <span>{it.label}</span>
        </Link>
      ))}
    </div>
  );
  }
