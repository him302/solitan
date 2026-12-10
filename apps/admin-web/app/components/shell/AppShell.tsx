'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon';
import { Button } from '../ui/primitives';
import { Puff } from '../ui/Puff';
import { useSession } from '../../lib/session';
import { useAttentionCounts } from '../../lib/queries';
import { initials } from '../../lib/format';

interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: IconName;
  badge?: 'salons' | 'complaints';
}

export const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', short: 'Home', icon: 'dashboard' },
  { href: '/salons', label: 'Salons', short: 'Salons', icon: 'store', badge: 'salons' },
  { href: '/reviews', label: 'Reviews', short: 'Reviews', icon: 'star' },
  { href: '/complaints', label: 'Complaints', short: 'Issues', icon: 'flag', badge: 'complaints' },
  { href: '/payments', label: 'Payments', short: 'Payments', icon: 'receipt' },
];

function Brand({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      className={`brand ${className ?? ''}`}
      aria-label="Soliton Admin, go to dashboard"
    >
      <span className="brand__mark">
        <Puff size={34} decorative state="idle" fallback={<span aria-hidden="true">S</span>} />
      </span>
      <span className="brand__text">
        <span className="brand__name">Soliton</span>
        <span className="brand__sub">Admin console</span>
      </span>
    </Link>
  );
}

function NotificationBell() {
  const { data } = useAttentionCounts();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const total = data ? data.pendingSalons + data.openComplaints : 0;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const label = data
    ? total > 0
      ? `Needs attention: ${total} item${total === 1 ? '' : 's'}`
      : 'Nothing needs attention'
    : 'Needs attention';

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <Button
        variant="ghost"
        iconOnly
        icon="bell"
        className="bell"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        {null}
      </Button>
      {total > 0 ? (
        <span className="bell__dot" aria-hidden style={{ pointerEvents: 'none' }}>
          {total > 99 ? '99+' : total}
        </span>
      ) : null}
      {open ? (
        <div className="popover" role="region" aria-label="Needs attention">
          <h2 style={{ fontSize: 15 }}>Needs attention</h2>
          {data ? (
            <ul className="popover__list">
              <li>
                <Link
                  className="popover__item"
                  href="/salons?status=pending"
                  onClick={() => setOpen(false)}
                >
                  <span>Salons waiting for approval</span>
                  <strong className="num">{data.pendingSalons}</strong>
                </Link>
              </li>
              <li>
                <Link
                  className="popover__item"
                  href="/complaints?status=open"
                  onClick={() => setOpen(false)}
                >
                  <span>Open complaints</span>
                  <strong className="num">
                    {data.openComplaints}
                    {data.openComplaintsMore ? '+' : ''}
                  </strong>
                </Link>
              </li>
            </ul>
          ) : (
            <p className="field__hint" style={{ marginTop: 8 }}>
              Counts are unavailable right now.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const { data: attention } = useAttentionCounts();
  const [railOpen, setRailOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const current =
    NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`)) ?? NAV[0]!;
  const badgeFor = (item: NavItem): number =>
    item.badge === 'salons'
      ? (attention?.pendingSalons ?? 0)
      : item.badge === 'complaints'
        ? (attention?.openComplaints ?? 0)
        : 0;

  const displayName = user.name ?? user.email ?? 'Admin';

  return (
    <div className="shell" data-rail-open={railOpen}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Primary">
        <Brand />
        <nav aria-label="Main navigation">
          <ul className="nav">
            {NAV.map((item) => {
              const count = badgeFor(item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="nav__link"
                    aria-current={item === current ? 'page' : undefined}
                    title={item.label}
                  >
                    <Icon name={item.icon} size={20} />
                    <span className="nav__text">{item.label}</span>
                    {count > 0 ? (
                      <span className="nav__count">
                        <span aria-hidden>{count}</span>
                        <span className="sr-only">, {count} need attention</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="sidebar__foot">
          <div className="sidebar__note">
            <Icon name="shield" size={18} />
            <span>Changes are recorded in the platform audit log.</span>
          </div>
          <Button
            variant="ghost"
            icon={railOpen ? 'chevronLeft' : 'chevronRight'}
            className="rail-toggle"
            iconOnly
            aria-label={railOpen ? 'Collapse navigation' : 'Expand navigation'}
            aria-expanded={railOpen}
            onClick={() => setRailOpen((o) => !o)}
          />
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Brand className="topbar__brand" />
          <div className="topbar__title">
            <h1>{current.label}</h1>
          </div>
          <div className="topbar__actions">
            <NotificationBell />
            <div className="profile" aria-label={`Signed in as ${displayName}`}>
              <span className="avatar" aria-hidden>
                {initials(user.name ?? user.email)}
              </span>
              <span className="profile__text">
                <span className="profile__name">{displayName}</span>
                <span className="profile__role">Platform admin</span>
              </span>
            </div>
            <Button
              variant="ghost"
              icon="logout"
              className="signout"
              loading={signingOut}
              onClick={async () => {
                setSigningOut(true);
                await signOut();
              }}
              aria-label="Sign out"
            >
              <span className="profile__text">Sign out</span>
            </Button>
          </div>
        </header>

        <main id="main" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav aria-label="Main navigation (mobile)">
        <ul className="bottom-nav">
          {NAV.map((item) => {
            const count = badgeFor(item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="bottom-nav__link"
                  aria-current={item === current ? 'page' : undefined}
                >
                  <Icon name={item.icon} size={22} />
                  <span>{item.short}</span>
                  {count > 0 ? (
                    <span className="bottom-nav__badge">
                      <span aria-hidden>{count}</span>
                      <span className="sr-only">, {count} need attention</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function ShellFallback() {
  return (
    <div className="center-page" aria-busy="true">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Puff state="waiting" size={80} />
        <p style={{ color: 'var(--sl-color-ink)' }}>Checking your session…</p>
      </div>
    </div>
  );
}
