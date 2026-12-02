import {setRequestLocale, getTranslations} from 'next-intl/server';

export default async function HomePage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'home'});

  return (
    <main className="hero">
      <div className="hero-inner">
        <span className="hero-badge">{t('subtitle')}</span>
        <h1>{t('title')}</h1>
        <p className="hero-desc">{t('description')}</p>
        <p><a className="button" href={`/${locale}/login`}>{t('signIn')}</a></p>
      </div>
    </main>
  );
}
