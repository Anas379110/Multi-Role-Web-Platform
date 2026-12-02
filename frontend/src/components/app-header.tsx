'use client';

import {useState} from 'react';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useTranslations, useLocale} from 'next-intl';
import {clearToken, type Session} from '@/lib/auth';

export function AppHeader({session}: {session: Session}) {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const otherLocale = locale === 'ar' ? 'en' : 'ar';
  const switchPath = pathname.replace(`/${locale}`, `/${otherLocale}`);
  const [menuOpen, setMenuOpen] = useState(false);
  const initial = (session.name || '?').trim().charAt(0);

  const links = (
    <>
      <Link href={`/${locale}/dashboard`} aria-current={pathname.endsWith('/dashboard') ? 'page' : undefined}>{t('dashboard')}</Link>
      {(session.role === 'Admin' || session.role === 'Manager') && (
        <>
          <Link href={`/${locale}/manage/requests`} aria-current={pathname.includes('/manage/requests') ? 'page' : undefined}>{t('manageRequests')}</Link>
          <Link href={`/${locale}/projects`} aria-current={pathname.includes('/projects') ? 'page' : undefined}>{t('projects')}</Link>
        </>
      )}
      {session.role === 'Admin' && (
        <>
          <Link href={`/${locale}/admin/users`} aria-current={pathname.includes('/admin/users') ? 'page' : undefined}>{t('users')}</Link>
          <Link href={`/${locale}/audit`} aria-current={pathname.includes('/audit') ? 'page' : undefined}>{t('audit')}</Link>
        </>
      )}
      {session.role === 'Customer' && (
        <>
          <Link href={`/${locale}/products`} aria-current={pathname.includes('/products') ? 'page' : undefined}>{t('products')}</Link>
          <Link href={`/${locale}/requests`} aria-current={pathname.endsWith('/requests') ? 'page' : undefined}>{t('requests')}</Link>
        </>
      )}
      {session.role === 'Employee' && (
        <Link href={`/${locale}/tasks`} aria-current={pathname.includes('/tasks') ? 'page' : undefined}>{t('tasks')}</Link>
      )}
    </>
  );

  return (
    <header className="app-header">
      <div style={{display: 'flex', alignItems: 'center', gap: 'var(--space-3)'}}>
        <Link href={`/${locale}/dashboard`} className="brand">
          <span className="brand-mark" aria-hidden="true">م</span>
          {t('brand')}
        </Link>
        <button
          type="button"
          className="menu-toggle"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      <nav className={menuOpen ? 'open' : undefined} onClick={() => setMenuOpen(false)}>
        {links}
        <Link href={switchPath} lang={otherLocale}>{t('localeSwitch')}</Link>
        <span className="header-nav-foot">
          <span className="header-user">
            <span className="avatar" aria-hidden="true">{initial}</span>
            {session.name}
          </span>
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={() => {
              clearToken();
              router.push(`/${locale}/login`);
            }}
          >
            {t('signOut')}
          </button>
        </span>
      </nav>
    </header>
  );
}
