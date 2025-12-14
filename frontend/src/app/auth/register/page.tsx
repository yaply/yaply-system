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

function RegisterPopupContent() {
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

    window.document.title = "Register | Yaply";
  }, []);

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
        ws.send(JSON.stringify({ type: "join", roomId }));
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailInput = document.querySelector("#email") as HTMLInputElement;
    const usernameInput = document.querySelector(
      "#username"
    ) as HTMLInputElement;
    const passwordInput = document.querySelector(
      "#password"
    ) as HTMLInputElement;
    const errorElement = document.querySelector(
      "#error"
    ) as HTMLParagraphElement;

    const email = emailInput?.value;
    const username = usernameInput?.value;
    const password = passwordInput?.value;

    if (errorElement) errorElement.innerText = "";

    if (!email || !username || !password) {
      if (errorElement) errorElement.innerText = "Please fill in all fields.";
      return;
    }

    if (!turnstileToken) {
      if (errorElement)
        errorElement.innerText =
          "Please wait for our anti-bot verification to complete.";
      return;
    }

    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    if (!usernameRegex.test(username)) {
      if (errorElement)
        errorElement.innerText =
          "Username must be 3-20 characters (letters, numbers, underscores).";
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      if (errorElement)
        errorElement.innerText = "Please enter a valid email address.";
      return;
    }

    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*(),.?":{}|<>_\-]{8,100}$/;
    if (!passwordRegex.test(password)) {
      if (errorElement)
        errorElement.innerText =
          "Password must be 8-100 characters with letters and numbers.";
      return;
    }

    fetch(`${BACKEND_URL}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Source": "embed",
      },
      body: JSON.stringify({
        email,
        username,
        password,
        turnstileToken: turnstileToken,
      }),
    })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json();
          const canWriteToLocalStorage = checkLocalStoragePermission();

          if (canWriteToLocalStorage) {
            localStorage.setItem("access_token", data.access_token);
            localStorage.setItem("refresh_token", data.refresh_token);

            if (window.parent) {
              if (data.access_token && data.refresh_token) {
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
            setAccessToken(data.access_token);
            setRefreshToken(data.refresh_token);
            setIsPopupOpen(true);
          }
        } else {
          turnstileRef.current?.reset();
          setTurnstileToken(null);

          const error = await response.json();
          if (errorElement) {
            errorElement.innerText =
              error.message || "Registration failed. Please try again.";
          }
        }
      })
      .catch(() => {
        if (errorElement) {
          errorElement.innerText =
            "A network error occurred. Please try again.";
        }
      });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4">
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
            />
          </div>

          <button
            type="submit"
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
            href="/auth/login"
            className="font-medium text-primary hover:underline focus:outline-none focus:ring-1 focus:ring-primary rounded focus:ring-offset-background"
          >
            Login
          </a>
        </div>
      </div>
    </div>
  );
}

// Main component with Suspense boundary
export default function RegisterPopup() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RegisterPopupContent />
    </Suspense>
  );
}
