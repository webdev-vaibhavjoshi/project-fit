/**
 * @file Root React application shell with React Query, React Router, ToastViewport, and dev routes.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { PageShell, HeaderBar } from '../components/layout';
import { Card, ToastViewport } from '../components/ui';
import { KitchenSinkScreen } from '../dev/kitchen-sink-screen';

function HomePlaceholder(): ReactElement {
  return (
    <PageShell>
      <HeaderBar title="NutriTrack AI" subtitle="Cobalt Glass Foundation" />
      <Card className="flex flex-col gap-2">
        <p className="text-sm font-medium text-ink">
          Offline-first nutrition &amp; body tracking workspace initialized.
        </p>
        {import.meta.env.DEV ? (
          <Link
            to="/__kitchen-sink"
            className="inline-flex min-h-[44px] items-center text-xs font-semibold text-primary underline underline-offset-2"
          >
            Open /__kitchen-sink UI gallery
          </Link>
        ) : null}
      </Card>
    </PageShell>
  );
}

/**
 * Root application component mounted at app startup.
 */
export function App(): ReactElement {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastViewport />
        <Routes>
          <Route path="/" element={<HomePlaceholder />} />
          {import.meta.env.DEV ? (
            <Route path="/__kitchen-sink" element={<KitchenSinkScreen />} />
          ) : null}
          <Route path="*" element={<HomePlaceholder />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
