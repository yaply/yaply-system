"use client";
import { useEffect, useState, Suspense, useRef } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaDiscord, FaFacebook } from "react-icons/fa";
import { RiCloseLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import { useSearchParams } from "next/navigation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import TransactionGate from "../TransactionGate";
import { backend } from "../useAuthTransaction";
function RegisterPopupContent() {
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
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || !turnstileToken || window.top !== window.self) return;
    const value = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value || '';
    const error = document.getElementById('error');
    const password = value('password');
    if (error) error.textContent = '';
    submitting.current = true; setBusy(true);
    try {
      const response = await fetch(`${backend}/api/auth/register`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'X-Auth-Source': 'embed' }, body: JSON.stringify({ embedTransaction: transaction, email: value('email'), username: value('username'), password, turnstileToken, ticket: searchParams.get('ticket') }) });
      const data = await response.json();
      if (!response.ok || !data.completed) throw new Error(data.message || 'Authentication failed.');
      window.location.replace('/auth/success?message=login-success');
    } catch (err) { if (error) error.textContent = err instanceof Error ? err.message : 'Authentication failed.'; }
    finally { turnstileRef.current?.reset(); setTurnstileToken(null); submitting.current = false; setBusy(false); }
  };
  return (
    <TransactionGate id={transaction}>
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4">
      <div className="relative bg-foreground p-6 pt-10 rounded-lg shadow-xl w-full max-w-sm border border-border">
        <button
          onClick={closeWindow}
          className="absolute top-3 right-3 p-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-foreground-hover transition-all duration-150 ease-in-out hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close registration window"
        >
          <RiCloseLine size={20} />
        </button>

        <h2 className="text-xl font-semibold mb-6 text-center text-text-primary">
          Create your Yaply Account
        </h2>

        <form className="space-y-5" onSubmit={handleRegister}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              Email
            </label>
            <input
              id="email"
              autoComplete="email"
              type="email"
              placeholder="you@example.com"
              className="w-full border border-border rounded-md px-3 py-2 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
            />
          </div>

          <div>
            <label
              htmlFor="username"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              Username
            </label>
            <input
              id="username"
              autoComplete="username"
              type="text"
              placeholder="Choose a username"
              className="w-full border border-border rounded-md px-3 py-2 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
              minLength={3}
              maxLength={20}
              pattern="^[a-zA-Z0-9_]{3,20}$"
            />
          </div>

          <div className="relative">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              Password
            </label>
            <input
              id="password"
              autoComplete="new-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              className="w-full border border-border rounded-md px-3 py-2 pr-10 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
              minLength={8}
              maxLength={100}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 top-6 flex items-center px-3 text-text-secondary hover:text-text-primary hover:bg-foreground-hover focus:outline-none focus:ring-1 focus:ring-primary rounded-r-md transition-colors duration-150" // Removed scale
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
            className="w-full bg-primary bg-gradient-to-br from-primary to-blue-600 dark:to-blue-500 text-white py-2 px-4 rounded-md font-medium transition-all duration-150 ease-in-out hover:opacity-90 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-background"
          >
            Register
          </button>
        </form>

        <div className="my-6 flex items-center">
          <div className="h-px bg-border flex-1" />
          <span className="px-3 text-xs text-text-secondary uppercase">
            Or register with
          </span>
          <div className="h-px bg-border flex-1" />
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleOAuthLogin("google")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2 px-4 rounded-md text-text-primary transition-all duration-150 ease-in-out hover:bg-foreground-hover hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary focus:ring-offset-background"
          >
            <FcGoogle size={20} />
            <span className="text-sm font-medium">Google</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("discord")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2 px-4 rounded-md text-text-primary transition-all duration-150 ease-in-out hover:bg-foreground-hover hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary focus:ring-offset-background"
          >
            <FaDiscord size={20} className="text-[#5865F2]" />
            <span className="text-sm font-medium">Discord</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("facebook")}
            className="w-full flex items-center justify-center gap-3 border border-border py-2 px-4 rounded-md text-text-primary transition-all duration-150 ease-in-out hover:bg-foreground-hover hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary focus:ring-offset-background"
          >
            <FaFacebook size={20} className="text-[#1877F2]" />
            <span className="text-sm font-medium">Facebook</span>
          </button>
        </div>

        <div className="mt-6 text-center text-sm">
          <span className="text-text-secondary">Already have an account? </span>
          <a
            href={`/auth/login?transaction=${transaction}`}
            className="font-medium text-primary hover:underline focus:outline-none focus:ring-1 focus:ring-primary rounded focus:ring-offset-background"
          >
            Login
          </a>
        </div>
      </div>
    </div>
    </TransactionGate>
  );
}

export default function RegisterPopup() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RegisterPopupContent />
    </Suspense>
  );
}
