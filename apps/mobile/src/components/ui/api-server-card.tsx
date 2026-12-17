/**
 * @file Shared card allowing users to configure and test the NutriTrack API server URL on device.
 */
import { useState, type ReactElement } from 'react';
import {
  DEFAULT_API_BASE_URL,
  checkApiHealth,
  getApiBaseUrl,
  setApiBaseUrl,
} from '../../lib/api-base-url';
import { Banner } from './banner';
import { Button } from './button';
import { Card } from './card';
import { Input } from './input';
import { showToast } from './toast';

export interface ApiServerCardProps {
  /** Whether to collapse behind a compact toggle initially. */
  collapsible?: boolean;
}

/**
 * Editable API Server URL panel shared across Auth and Settings Account screens.
 */
export function ApiServerCard({ collapsible = false }: ApiServerCardProps): ReactElement {
  const [expanded, setExpanded] = useState(!collapsible);
  const [urlInput, setUrlInput] = useState(() => getApiBaseUrl());
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSaveAndTest = async (): Promise<void> => {
    setStatus(null);
    let normalized: string;
    try {
      normalized = setApiBaseUrl(urlInput);
      setUrlInput(normalized);
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Enter a valid http:// or https:// URL',
      });
      return;
    }

    setTesting(true);
    try {
      const ok = await checkApiHealth(normalized);
      if (ok) {
        setStatus({ ok: true, message: `Connected to ${normalized}` });
        showToast('API server connected', { tone: 'success' });
      } else {
        setStatus({
          ok: false,
          message: `Server not reachable at ${normalized}. On a phone over Wi-Fi, use http://<your-computer-IP>:4000.`,
        });
      }
    } finally {
      setTesting(false);
    }
  };

  if (collapsible && !expanded) {
    return (
      <div className="flex flex-col items-center gap-1 pt-1 text-center">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="min-h-[44px] px-3 text-xs font-medium text-ink-muted underline"
        >
          Server: {getApiBaseUrl()} · Change API URL
        </button>
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-ink">API Server URL</h2>
          <p className="text-xs text-ink-muted">
            Needed for sign up, login, and cloud sync (default: {DEFAULT_API_BASE_URL})
          </p>
        </div>
        {collapsible ? (
          <Button variant="ghost" size="sm" onClick={() => setExpanded(false)}>
            Hide
          </Button>
        ) : null}
      </div>

      <Input
        label="Server URL"
        type="url"
        placeholder="http://172.16.22.60:4000"
        value={urlInput}
        onChange={(e) => setUrlInput(e.target.value)}
      />

      {status ? (
        <Banner
          tone={status.ok ? 'info' : 'warning'}
          title={status.ok ? 'Server online' : 'Cannot reach server'}
          description={status.message}
        />
      ) : null}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          fullWidth
          loading={testing}
          onClick={handleSaveAndTest}
        >
          Save &amp; test connection
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            const reset = setApiBaseUrl('');
            setUrlInput(reset);
            setStatus(null);
          }}
        >
          Reset
        </Button>
      </div>
    </Card>
  );
}
