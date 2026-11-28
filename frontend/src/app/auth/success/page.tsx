"use client";
export default function SuccessPage() {
  return <main className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4"><section className="bg-foreground border border-border rounded-xl p-8 max-w-md text-center space-y-4"><h1 className="text-2xl font-bold">You're signed in!</h1><p>Return to the Yaply discussion. Your session will connect automatically.</p><button className="bg-primary text-white rounded-lg px-5 py-3" onClick={() => window.close()}>Close this tab</button></section></main>;
}
