"use client";
import { useEffect, useRef, useState } from 'react';
import SHA256 from 'crypto-js/sha256';
import { embedSession } from './sessionStorage';
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
const api = process.env.NEXT_PUBLIC_BACKEND_URL;
const call = async (path: string, body: object, signal?: AbortSignal) => {
  const request = new AbortController();
  const abort = () => request.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 12000);
  try { return await fetch(`${api}/api/auth/embed/${path}`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: request.signal }); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
};
export const requestEmbedLogin = () => window.dispatchEvent(new Event('yaply:request-login'));
type Attempt = { id: string; verifier: string; url: string; controller: AbortController; expires: number; ready: Promise<Response> };
export function useEmbedAuth(onSuccess: () => void) {
  const active = useRef<Attempt | null>(null);
  const success = useRef(onSuccess); success.current = onSuccess;
  const [pending, setPending] = useState<{ url: string; code: string } | null>(null);
  const [error, setError] = useState('');
  const cancel = () => {
    const attempt = active.current; active.current = null; setPending(null);
    if (attempt) { attempt.controller.abort(); void attempt.ready.then(() => call('cancel', { id: attempt.id, verifier: attempt.verifier })).catch(() => {}); }
  };
  useEffect(() => {
    const open = () => {
      if (active.current) { window.open(active.current.url, '_blank', 'noopener,noreferrer'); return; }
      setError('');
      if (!window.isSecureContext || !window.crypto?.getRandomValues) { setError('Sign-in requires a secure HTTPS connection.'); return; }
      const id = random(), verifier = random();
      const url = `${window.location.origin}/auth/login?transaction=${id}`;
      const controller = new AbortController();
      // Open synchronously while the original click still has user activation.
      window.open(url, '_blank', 'noopener,noreferrer');
      const ready = call('start', { id, challenge: SHA256(verifier).toString(), site: document.referrer || (window.top === window.self ? window.location.origin : '') });
      const attempt = { id, verifier, url, controller, expires: Date.now() + 600000, ready };
      active.current = attempt; setPending({ url, code: id.slice(0, 8).toUpperCase() });
      const run = async () => {
        try {
          if (!(await ready).ok) throw new Error('Could not start sign-in. Please try again.');
          while (!controller.signal.aborted && Date.now() < attempt.expires) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            if (controller.signal.aborted) return;
            let response: Response;
            try { response = await call('status', { id, verifier }, controller.signal); } catch { continue; }
            if (response.status === 404) throw new Error('Sign-in expired. Please try again.');
            if (!response.ok) continue;
            const { status } = await response.json();
            if (status === 'authenticated') {
              const exchange = await call('exchange', { id, verifier }, controller.signal);
              if (!exchange.ok) throw new Error('Could not connect your session. Please try again.');
              const tokens = await exchange.json();
              if (active.current !== attempt || controller.signal.aborted) return;
              if (!tokens.access_token || !tokens.refresh_token) throw new Error('Invalid session response.');
              embedSession.setItem('access_token', tokens.access_token); embedSession.setItem('refresh_token', tokens.refresh_token);
              active.current = null; setPending(null); success.current(); return;
            }
            if (status !== 'pending') throw new Error('Sign-in ended. Please try again.');
          }
          if (!controller.signal.aborted) throw new Error('Sign-in expired. Please try again.');
        } catch (err) {
          if (active.current !== attempt || controller.signal.aborted) return;
          active.current = null; setPending(null); setError(err instanceof Error ? err.message : 'Sign-in failed.');
          void call('cancel', { id, verifier }).catch(() => {});
        }
      };
      void run();
    };
    window.addEventListener('yaply:request-login', open);
    return () => { window.removeEventListener('yaply:request-login', open); const attempt = active.current; active.current = null; if (attempt) { attempt.controller.abort(); void attempt.ready.then(() => call('cancel', { id: attempt.id, verifier: attempt.verifier })).catch(() => {}); } };
  }, []);
  return { pending, error, cancel };
}
