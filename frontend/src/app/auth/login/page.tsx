"use client";
import { useEffect, useState, Suspense, useRef } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaDiscord, FaFacebook } from "react-icons/fa";
import { RiCloseLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import { useSearchParams } from "next/navigation";
import { Turnstile } from "@marsidev/react-turnstile";

import CryptoJS from "crypto-js";

// Utility to generate a strong random key
function generateRandomKey(length = 32) {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Utility to generate a long random room ID
function generateRoomId(length = 32) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    result += chars[array[i] % chars.length];
  }
  return result;
}

function LoginPopupContent() {
  const searchParams = useSearchParams();
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;
  const [showPassword, setShowPassword] = useState(false);
  const noPopup = searchParams.get("nopopup") === "true";
  const [roomId] = useState(generateRoomId());
  const [sharedKey] = useState(generateRandomKey());

  const [accessToken, setAccessToken] = useState<string>("");
  const [refreshToken, setRefreshToken] = useState<string>("");
  const [wss, setWss] = useState<WebSocket | null>(null);

  const [isPopupOpen, setIsPopupOpen] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<any>(null);

  useEffect(() => {
    const openerTheme =
      window.opener?.document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
    const savedTheme = localStorage.getItem("theme") || openerTheme;
    document.documentElement.className = savedTheme;
    window.document.title = "Login | Yaply";
  }, []);

  // Function to test localStorage availability
  const checkLocalStoragePermission = (): boolean => {
    try {
      const testKey = "__storage_test__";
      localStorage.setItem(testKey, "test");
      localStorage.removeItem(testKey);
      console.log("✅ localStorage is available and writable.");
      return true;
    } catch (e) {
      console.warn("⚠️ localStorage not writable or permission denied:", e);
      return false;
    }
  };

  // Handle the permission request
  const handleGrantPermission = async () => {
    if ("requestStorageAccess" in document) {
      try {
        await document.requestStorageAccess();
        console.log("✅ Storage access granted.");
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);

        if (window.parent) {
          if (accessToken && refreshToken) {
            try {
              window.parent?.postMessage(
                { type: "LOGIN_SUCCESS" },
                "*" // parent site (e.g. anikuro.ru)
              );
              if (wss) wss.close();
              window.close();
              return;
            } catch (error) {
              console.error("Failed to postMessage to opener:", error);
            }
          } else {
            console.error(
              "No access or refresh token found in URL parameters."
            );
            if (wss) wss.close();
            window.close();
            return;
          }
        }
      } catch (err) {
        console.warn("❌ Storage access denied:", err);
      }
    } else {
      console.log("ℹ️ requestStorageAccess() not supported in this browser.");
    }

    setIsPopupOpen(false);
  };

  const closeWindow = () => {
    if (window.parent !== window) {
      // We're inside an iframe
      window.parent.postMessage(
        {
          type: "CANCEL_LOGIN",
        },
        "*"
      );
      return;
    }

    window.close();
  };

  const handleOAuthLogin = (provider: string) => {
    const state = encodeURIComponent(
      JSON.stringify({ from: "embed", roomid: roomId, key: sharedKey })
    );
    const url = `${BACKEND_URL}/api/auth/oauth/${provider}?state=${state}`;

    if (noPopup) {
      window.open(url, "_blank");

      const landingPageUrl = process.env.NEXT_PUBLIC_BACKEND_URL!; // e.g. "https://example.com"

      const protocol =
        process.env.NEXT_PUBLIC_NODE_ENV === "production" ? "wss" : "ws";

      // Remove the http(s):// from the URL to get host + port if any
      const ws_url = landingPageUrl.replace(/^https?:\/\//, "");

      const ws = new WebSocket(`${protocol}://${ws_url}`); // assuming your backend WS endpoint is /ws
      setWss(ws);

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "join", roomid: roomId }));
        console.log("Websocket opened, listening...", roomId);
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        console.log("Received message from Websocket:", event.data);
        if (data.type === "relay") {
          const bytes = CryptoJS.AES.decrypt(data.ciphertext, sharedKey);
          const decrypted = JSON.parse(bytes.toString(CryptoJS.enc.Utf8));

          const access_token = decrypted.access_token;
          const refresh_token = decrypted.refresh_token;

          const canWriteToLocalStorage = checkLocalStoragePermission();

          if (canWriteToLocalStorage) {
            localStorage.setItem("access_token", access_token);
            localStorage.setItem("refresh_token", refresh_token);

            if (window.parent) {
              if (access_token && refresh_token) {
                try {
                  window.parent?.postMessage(
                    { type: "LOGIN_SUCCESS" },
                    "*" // parent site (e.g. anikuro.ru)
                  );
                  ws.close();
                  window.close();
                  return;
                } catch (error) {
                  console.error("Failed to postMessage to opener:", error);
                }
              } else {
                console.error(
                  "No access or refresh token found in URL parameters."
                );
                ws.close();
                window.close();
                return;
              }
            }
          } else {
            setAccessToken(access_token);
            setRefreshToken(refresh_token);
            setIsPopupOpen(true);
          }
        }
      };
    } else {
      window.location.href = url;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (
      document.querySelector('input[type="email"]') as HTMLInputElement
    )?.value;
    const password = (document.querySelector("#password") as HTMLInputElement)
      ?.value;
    const errorElement = document.querySelector(
      "#error"
    ) as HTMLParagraphElement;

    if (!email || !password) {
      if (errorElement) errorElement.innerText = "Please fill in all fields.";
      return;
    }
    if (!turnstileToken) {
      if (errorElement)
        errorElement.innerText =
          "Please wait for our anti-bot verification to complete.";
      return;
    }

    if (errorElement) errorElement.innerText = "";

    fetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Source": "embed",
      },
      body: JSON.stringify({ email, password, turnstileToken: turnstileToken }),
    })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json();

          const access_token = data.access_token;
          const refresh_token = data.refresh_token;

          const canWriteToLocalStorage = checkLocalStoragePermission();

          if (canWriteToLocalStorage) {
            localStorage.setItem("access_token", access_token);
            localStorage.setItem("refresh_token", refresh_token);

            if (window.parent) {
              if (access_token && refresh_token) {
                try {
                  window.parent?.postMessage(
                    { type: "LOGIN_SUCCESS" },
                    "*" // parent site (e.g. anikuro.ru)
                  );
                  if (wss) wss.close();
                  window.close();
                  return;
                } catch (error) {
                  console.error("Failed to postMessage to opener:", error);
                }
              } else {
                console.error(
                  "No access or refresh token found in URL parameters."
                );
                if (wss) wss.close();
                window.close();
                return;
              }
            }
          } else {
            setAccessToken(access_token);
            setRefreshToken(refresh_token);
            setIsPopupOpen(true);
          }
        } else {
          turnstileRef.current?.reset();
          setTurnstileToken(null);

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
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4 relative overflow-hidden">
      {/* Subtle background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      {isPopupOpen && (
        <div
          className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
          style={{ left: "50%", transform: "translate(-50%, -50%)" }}
        >
          <p
            className="text-gray-900 mb-2 text-center"
            style={{ fontSize: "4rem" }}
          >
            ⚠️
          </p>
          <p className="text-base text-gray-800 mb-4 text-center">
            We need special permission for Yaply to sign you in properly.
          </p>
          <div className="flex justify-center">
            <button
              onClick={handleGrantPermission}
              className="bg-blue-600 text-white px-5 py-2 rounded-xl text-base hover:bg-blue-700 transition"
            >
              OK
            </button>
          </div>
        </div>
      )}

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
            />
          </div>

          <button
            type="submit"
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
            href="/auth/register"
            className="font-semibold text-primary hover:text-primary/80 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50 rounded px-1"
          >
            Sign up
          </a>
        </div>
      </div>
    </div>
  );
}

// Main component with Suspense boundary
export default function LoginPopup() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginPopupContent />
    </Suspense>
  );
}
