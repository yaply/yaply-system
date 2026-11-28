"use client";
import { useAuthTransaction } from './useAuthTransaction';
export default function TransactionGate({ id, children }: { id: string; children: React.ReactNode }) {
  const { site, error, approved, setApproved } = useAuthTransaction(id);
  if (approved && site && !error) return <>{children}</>;
  return <main className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4"><section className="max-w-md w-full bg-foreground border border-border rounded-xl p-6 space-y-4">
    <h1 className="text-xl font-bold">Connect your Yaply account</h1>
    {error ? <p role="alert">{error}</p> : !site ? <p>Checking your sign-in request…</p> : <>
      <p>Only continue if you just requested login in the discussion on:</p><p className="font-semibold break-all">{site}</p>
      <p>Match this code with the one displayed in the discussion:</p><p className="font-mono text-lg">{id.slice(0, 8).toUpperCase()}</p>
      <p className="text-sm">Do not approve a request or code sent to you by someone else.</p>
      <button className="w-full bg-primary text-white rounded-lg p-3" onClick={() => setApproved(true)}>Continue to Yaply</button>
    </>}
    <button className="underline" onClick={() => window.close()}>Close tab</button>
  </section></main>;
}
