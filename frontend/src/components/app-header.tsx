'use client';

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

  return (
    <header className="app-header">
      <Link href={`/${locale}/dashboard`} className="brand">{t('brand')}</Link>
      <nav>
        <Link href={`/${locale}/dashboard`} aria-current={pathname.endsWith('/dashboard') ? 'page' : undefined}>{t('dashboard')}</Link>
        {session.role === 'Admin' && (
          <Link href={`/${locale}/admin/users`} aria-current={pathname.includes('/admin/users') ? 'page' : undefined}>{t('users')}</Link>
        )}
        <Link href={switchPath} lang={otherLocale}>{t('localeSwitch')}</Link>
        <span className="muted">{session.name}</span>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            clearToken();
            router.push(`/${locale}/login`);
          }}
        >
          {t('signOut')}
        </button>
      </nav>
    </header>
  );
}
