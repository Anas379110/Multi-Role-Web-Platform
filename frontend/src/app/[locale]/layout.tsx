import type {ReactNode} from 'react';
import {NextIntlClientProvider} from 'next-intl';
import {setRequestLocale, getMessages} from 'next-intl/server';
import {notFound} from 'next/navigation';
import {Inter, Cairo} from 'next/font/google';
import {routing} from '@/i18n/routing';
import {Providers} from '@/components/providers';
import '../globals.css';

const inter = Inter({subsets: ['latin'], variable: '--font-inter', display: 'swap'});
const cairo = Cairo({subsets: ['arabic'], variable: '--font-cairo', display: 'swap'});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  if (!routing.locales.includes(locale as 'en' | 'ar')) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className={`${inter.variable} ${cairo.variable}`}>
      <body>
        <NextIntlClientProvider messages={messages}><Providers>{children}</Providers></NextIntlClientProvider>
      </body>
    </html>
  );
}
