"use client";
import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaDiscord, FaFacebook } from "react-icons/fa";
import { RiCloseLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";

export default function LoginPopup() {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const openerTheme = window.opener?.document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    const savedTheme = localStorage.getItem('theme') || openerTheme;
    document.documentElement.className = savedTheme;
    window.document.title = "Login | Yaply";
  }, []);

  const closeWindow = () => {
    window.close();
  };

  const handleOAuthLogin = (provider: string) => {
    const state = encodeURIComponent(JSON.stringify({ from: 'embed' }));
    window.location.href = `${BACKEND_URL}/api/auth/oauth/${provider}?state=${state}`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (
      document.querySelector('input[type="email"]') as HTMLInputElement
    )?.value;
    const password = (
      document.querySelector('#password') as HTMLInputElement // Use ID selector
    )?.value;
    const errorElement = document.querySelector("#error") as HTMLParagraphElement;

    if (!email || !password) {
      if (errorElement) errorElement.innerText = "Please fill in all fields.";
      return;
    }
    if (errorElement) errorElement.innerText = "";

    fetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
      .then(async (response) => {
        if (response.ok) {
          closeWindow();
        } else {
          const error = await response.json();
          if (errorElement) {
            errorElement.innerText =
              error.message || "An error occurred. Please try again later.";
          }
        }
      })
      .catch(() => {
        if (errorElement) {
          errorElement.innerText = "An error occurred. Please try again later.";
        }
      });
  };


  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4">
      <div className="relative bg-foreground p-6 pt-10 rounded-lg shadow-xl w-full max-w-sm border border-border">
        <button
          onClick={closeWindow}
          className="absolute top-3 right-3 p-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-foreground-hover transition-all duration-150 ease-in-out hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close login window"
        >
          <RiCloseLine size={20} />
        </button>

        <h2 className="text-xl font-semibold mb-6 text-center text-text-primary">Login to Yaply</h2>

        <form className="space-y-5" onSubmit={handleLogin}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-1">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              className="w-full border border-border rounded-md px-3 py-2 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
            />
          </div>
          <div className="relative">
            <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1">Password</label>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              className="w-full border border-border rounded-md px-3 py-2 pr-10 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 top-6 flex items-center px-3 text-text-secondary hover:text-text-primary hover:bg-foreground-hover focus:outline-none focus:ring-1 focus:ring-primary rounded-r-md transition-all duration-150 ease-in-out"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <RiEyeOffLine size={20} /> : <RiEyeLine size={20} />}
            </button>
          </div>

          <p className="text-red-500 dark:text-red-400 text-sm min-h-[1.25rem]" id="error"></p>

          <button
            type="submit"
            className="w-full bg-primary bg-gradient-to-br from-primary to-blue-600 dark:to-blue-500 text-white py-2 px-4 rounded-md font-medium transition-all duration-150 ease-in-out hover:opacity-90 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-background"
          >
            Login
          </button>
        </form>

        <div className="my-6 flex items-center">
          <div className="h-px bg-border flex-1" />
          <span className="px-3 text-xs text-text-secondary uppercase">Or continue with</span>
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
          <span className="text-text-secondary">Don&apos;t have an account? </span>
          <a href="/auth/register" className="font-medium text-primary hover:underline focus:outline-none focus:ring-1 focus:ring-primary rounded focus:ring-offset-background">
            Register
          </a>
        </div>

      </div>
    </div>
  );
}