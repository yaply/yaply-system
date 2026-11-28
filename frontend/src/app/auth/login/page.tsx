"use client";
import { useEffect, useState, Suspense, useRef } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaDiscord, FaFacebook } from "react-icons/fa";
import { RiCloseLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import { useSearchParams } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import TransactionGate from "../TransactionGate";
import { backend } from "../useAuthTransaction";
function LoginPopupContent() {
  const searchParams = useSearchParams();
  const transaction = searchParams.get("transaction") || "";
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  useEffect(() => { try { document.documentElement.className = localStorage.getItem('theme') || 'light'; } catch {} }, []);
  const closeWindow = () => window.close();
  const handleOAuthLogin = (provider: string) => {
    const state = encodeURIComponent(JSON.stringify({ from: 'embed', transaction }));
    window.location.assign(`${backend}/api/auth/oauth/${provider}?state=${state}`);
  };
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || !turnstileToken || window.top !== window.self) return;
    const value = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value || '';
    const error = document.getElementById('error');
    const password = value('password');
    if (error) error.textContent = '';
    submitting.current = true; setBusy(true);
    try {
      const response = await fetch(`${backend}/api/auth/login`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'X-Auth-Source': 'embed' }, body: JSON.stringify({ embedTransaction: transaction, email: value('email'), username: value('username'), password, turnstileToken, ticket: searchParams.get('ticket') }) });
      const data = await response.json();
      if (!response.ok || !data.completed) throw new Error(data.message || 'Authentication failed.');
      window.location.replace('/auth/success?message=login-success');
    } catch (err) { if (error) error.textContent = err instanceof Error ? err.message : 'Authentication failed.'; }
    finally { turnstileRef.current?.reset(); setTurnstileToken(null); submitting.current = false; setBusy(false); }
  };
  return (
    <TransactionGate id={transaction}>
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4 relative overflow-hidden">
      {/* Subtle background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="relative bg-foreground p-8 rounded-2xl shadow-2xl w-full max-w-md border border-border/50 backdrop-blur-sm z-10">
        <button
          onClick={closeWindow}
          className="absolute top-4 right-4 p-1.5 rounded-full text-text-secondary hover:text-text-primary hover:bg-foreground-hover transition-all duration-200 ease-in-out hover:rotate-90 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close login window"
        >
          <RiCloseLine size={22} />
        </button>

        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold mb-2 text-text-primary">
            Welcome back
          </h2>
          <p className="text-sm text-text-secondary">
            Sign in to continue to Yaply
          </p>
        </div>

        <form className="space-y-5" onSubmit={handleLogin}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-text-primary mb-2"
            >
              Email
            </label>
            <input
              id="email"
              autoComplete="email"
              type="email"
              placeholder="you@example.com"
              className="w-full border border-border rounded-lg px-4 py-2.5 bg-background text-text-primary placeholder-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              required
            />
          </div>
          <div className="relative">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-text-primary mb-2"
            >
              Password
            </label>
            <input
              id="password"
              autoComplete="current-password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              className="w-full border border-border rounded-lg px-4 py-2.5 pr-11 bg-background text-text-primary placeholder-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 top-7 flex items-center px-3 text-text-secondary hover:text-text-primary focus:outline-none transition-colors duration-200"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <RiEyeOffLine size={20} />
              ) : (
                <RiEyeLine size={20} />
              )}
            </button>
          </div>

          <p
            className="text-red-500 dark:text-red-400 text-sm min-h-[1.25rem]"
            id="error"
          ></p>

          <div className="flex justify-center mb-2">
            <Turnstile
              ref={turnstileRef}
              siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
              onSuccess={(token) => setTurnstileToken(token)}
              onExpire={() => setTurnstileToken(null)}
              onError={() => setTurnstileToken(null)}
            />
          </div>

          <button
            type="submit"
            disabled={busy || !turnstileToken}
            className="w-full bg-primary text-white py-3 px-4 rounded-lg font-semibold transition-all duration-200 ease-in-out hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-background active:scale-[0.98]"
          >
            Sign in
          </button>
        </form>

        <div className="my-8 flex items-center">
          <div className="h-px bg-border flex-1" />
          <span className="px-4 text-xs text-text-secondary font-medium">
            or
          </span>
          <div className="h-px bg-border flex-1" />
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleOAuthLogin("google")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2.5 px-4 rounded-lg text-text-primary transition-all duration-200 ease-in-out hover:bg-foreground-hover hover:border-border/80 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 active:scale-[0.98]"
          >
            <FcGoogle size={20} />
            <span className="text-sm font-medium">Continue with Google</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("discord")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2.5 px-4 rounded-lg text-text-primary transition-all duration-200 ease-in-out hover:bg-foreground-hover hover:border-border/80 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 active:scale-[0.98]"
          >
            <FaDiscord size={20} className="text-[#5865F2]" />
            <span className="text-sm font-medium">Continue with Discord</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("facebook")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2.5 px-4 rounded-lg text-text-primary transition-all duration-200 ease-in-out hover:bg-foreground-hover hover:border-border/80 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 active:scale-[0.98]"
          >
            <FaFacebook size={20} className="text-[#1877F2]" />
            <span className="text-sm font-medium">Continue with Facebook</span>
          </button>
        </div>

        <div className="mt-8 text-center text-sm">
          <span className="text-text-secondary">
            Don&apos;t have an account?{" "}
          </span>
          <a
            href={`/auth/register?transaction=${transaction}`}
            className="font-semibold text-primary hover:text-primary/80 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50 rounded px-1"
          >
            Sign up
          </a>
        </div>
      </div>
    </div>
    </TransactionGate>
  );
}

export default function LoginPopup() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginPopupContent />
    </Suspense>
  );
}
