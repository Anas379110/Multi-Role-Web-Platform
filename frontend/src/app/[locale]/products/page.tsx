'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';
import {productDescLabel, productLabel} from '@/lib/labels';

type Product = { id: string; name: string; description: string; price: number };

export default function ProductsPage() {
  const t = useTranslations('work');
  const locale = useLocale();
  const { session, token, ready } = useSession();
  const queryClient = useQueryClient();
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const products = useQuery({
    queryKey: ['products'],
    queryFn: () => api<Product[]>('/products', { token }),
    enabled: ready && Boolean(token),
  });
  const request = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      api('/requests', { method: 'POST', body: { productId, quantity }, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['requests'] }),
  });

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('productsTitle')}</h1>
        </div>
        {products.isPending && <p className="loading-line">{t('loadingProducts')}</p>}
        {products.isError && <div className="alert-error" role="alert">{t('productsFailed')}</div>}
        {products.data && products.data.length === 0 && <p className="empty">{t('noProducts')}</p>}
        <div className="grid-cards">
          {products.data?.map((p) => (
            <div className="card product-card" key={p.id}>
              <h2>{productLabel(p.name, t)}</h2>
              {p.description && <p className="muted">{productDescLabel(p.description, t)}</p>}
              <p className="price">{new Intl.NumberFormat(locale, {style: 'currency', currency: 'USD', maximumFractionDigits: 0}).format(p.price)}</p>
              {request.isError && <div className="alert-error" role="alert">{t('requestFailed')}</div>}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  request.mutate({ productId: p.id, quantity: quantities[p.id] ?? 1 });
                }}
                style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'end', flexWrap: 'wrap' }}
              >
                <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: '6rem' }}>
                  <label htmlFor={`qty-${p.id}`}>{t('quantity')}</label>
                  <input
                    id={`qty-${p.id}`} type="number" min={1} value={quantities[p.id] ?? 1}
                    onChange={(e) => setQuantities({ ...quantities, [p.id]: Number(e.target.value) })}
                  />
                </div>
                <button type="submit" className="button" disabled={request.isPending}>{t('request')}</button>
              </form>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
