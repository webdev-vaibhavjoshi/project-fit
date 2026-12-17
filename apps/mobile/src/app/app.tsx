/**
 * @file Root React application shell for NutriTrack AI.
 */
import type { ReactElement } from 'react';

/**
 * Root application component mounted at app startup.
 */
export function App(): ReactElement {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-screen max-w-md flex-col justify-between px-page-margin py-gutter-lg">
      <section className="cobalt-card rounded-card p-card-pad">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          NutriTrack AI
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
          Cobalt Glass Foundation
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Offline-first nutrition &amp; body tracking workspace initialized.
        </p>
      </section>
    </main>
  );
}
