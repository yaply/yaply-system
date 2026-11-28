"use client";
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TransactionGate from '../TransactionGate';
import { backend } from '../useAuthTransaction';
function Approve() {
  const params = useSearchParams();
  const id = params.get('transaction') || '';
  const ticket = params.get('ticket') || '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const approve = async () => {
    if (busy || window.self !== window.top) return;
    setBusy(true); setError('');
    try {
      const res = await fetch(`${backend}/api/auth/embed/approve`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ticket }) });
      if (!res.ok) throw new Error('This approval is no longer available. Return to the discussion and try again.');
      window.location.replace('/auth/success?message=login-success');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not approve sign-in.'); setBusy(false); }
  };
  return <TransactionGate id={id}><main className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4"><section className="bg-foreground border border-border rounded-xl p-6 space-y-4 max-w-md"><h1 className="text-xl font-bold">Confirm sign-in</h1><p>Connect the account you just authenticated to the discussion you requested.</p><button disabled={busy} className="bg-primary text-white rounded-lg p-3 w-full" onClick={approve}>Approve sign-in</button>{error && <p role="alert">{error}</p>}</section></main></TransactionGate>;
}
export default function ApprovePage() { return <Suspense fallback={<div>Loading…</div>}><Approve /></Suspense>; }
