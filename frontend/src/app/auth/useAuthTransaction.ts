"use client";
import { useEffect, useState } from 'react';
export const backend = process.env.NEXT_PUBLIC_BACKEND_URL;
export function useAuthTransaction(id: string) {
  const [site, setSite] = useState('');
  const [error, setError] = useState('');
  const [approved, setApproved] = useState(false);
  useEffect(() => {
    if (window.self !== window.top || !/^[a-f0-9]{64}$/.test(id)) { setError('Open a new sign-in request from the Yaply discussion.'); return; }
    let stopped = false;
    const controller = new AbortController();
    const run = async () => {
      for (let attempt = 0; attempt < 8 && !stopped; attempt++) {
        try {
          const response = await fetch(`${backend}/api/auth/embed/info`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal: controller.signal, credentials: 'omit' });
          if (response.ok) { const data = await response.json(); if (!stopped) setSite(data.site); return; }
        } catch { if (stopped) return; }
        await new Promise(resolve => setTimeout(resolve, 750));
      }
      if (!stopped) setError('This sign-in request is unavailable or expired. Return to the discussion and try again.');
    };
    run();
    return () => { stopped = true; controller.abort(); };
  }, [id]);
  return { site, error, approved, setApproved };
}
