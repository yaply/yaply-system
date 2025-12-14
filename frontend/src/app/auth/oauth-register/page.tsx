"use client";
import { useEffect, useRef, useState } from "react";
import { RiCloseLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import CryptoJS from "crypto-js";
import { Turnstile } from "@marsidev/react-turnstile";

export default function OAuthRegisterPopup() {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<any>(null);

  useEffect(() => {
    const openerTheme =
      window.opener?.document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
    const savedTheme = localStorage.getItem("theme") || openerTheme;
    document.documentElement.className = savedTheme;

    window.document.title = "Complete Registration | Yaply";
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

  const handleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    const passwordInput = document.querySelector(
      "#password"
    ) as HTMLInputElement;
    const confirmPasswordInput = document.querySelector(
      "#confirm-password"
    ) as HTMLInputElement;
    const errorElement = document.querySelector(
      "#error"
    ) as HTMLParagraphElement;

    const password = passwordInput?.value;
    const confirm_password = confirmPasswordInput?.value;

    if (errorElement) errorElement.innerText = "";

    if (!password || !confirm_password) {
      if (errorElement) errorElement.innerText = "Please fill in all fields.";
      return;
    }

    if (!turnstileToken) {
      if (errorElement)
        errorElement.innerText =
          "Please wait for our anti-bot verification to complete.";
      return;
    }

    if (password !== confirm_password) {
      if (errorElement) errorElement.innerText = "Passwords do not match.";
      return;
    }

    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*(),.?":{}|<>_\-]{8,100}$/;
    if (!passwordRegex.test(password)) {
      if (errorElement)
        errorElement.innerText =
          "Password must be at least 8 characters long and contain at least one letter and one number.";
      return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get("token");
    const roomid = urlParams.get("roomid");
    const key = urlParams.get("key");

    if (!token) {
      if (errorElement)
        errorElement.innerText =
          "Invalid registration link. Please try logging in again.";
      return;
    }

    fetch(`${BACKEND_URL}/api/auth/oauth/finish`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Source": "embed",
      },
      body: JSON.stringify({ token, password, turnstileToken: turnstileToken }),
    })
      .then(async (response) => {
        if (response.ok) {
          const data = await response.json();
          if (data.access_token && data.refresh_token) {
            localStorage.setItem("access_token", data.access_token);
            localStorage.setItem("refresh_token", data.refresh_token);
          }

          if (window.parent) {
            if (data.access_token && data.refresh_token) {
              const access_token = data.access_token;
              const refresh_token = data.refresh_token;

              // sendTokens returns a Promise that resolves when the WS onopen has sent the messages.
              const sendTokens = (): Promise<void> =>
                new Promise<void>((resolve, reject) => {
                  if (!access_token || !refresh_token || !roomid || !key) {
                    // nothing to send
                    resolve();
                    return;
                  }

                  try {
                    const landingPageUrl = process.env.NEXT_PUBLIC_BACKEND_URL!; // e.g. "https://example.com"
                    const protocol =
                      process.env.NEXT_PUBLIC_NODE_ENV === "production"
                        ? "wss"
                        : "ws";
                    const ws_url = landingPageUrl.replace(/^https?:\/\//, "");
                    const ws = new WebSocket(`${protocol}://${ws_url}`);

                    let settled = false;
                    const connectTimeout = window.setTimeout(() => {
                      if (!settled) {
                        settled = true;
                        reject(new Error("WebSocket connect timeout"));
                      }
                    }, 5000); // fail after 5s

                    ws.onopen = () => {
                      try {
                        // Join the room (use property name your server expects: roomId)
                        ws.send(
                          JSON.stringify({ type: "join", roomid: roomid })
                        );

                        const ciphertext = CryptoJS.AES.encrypt(
                          JSON.stringify({
                            access_token: access_token,
                            refresh_token: refresh_token,
                          }),
                          key || ""
                        ).toString();

                        // Send the ciphertext for relay
                        ws.send(JSON.stringify({ type: "relay", ciphertext }));

                        console.log("Message sent: Websocket");

                        // Give server a small moment to receive+relay — resolve after a short delay
                        setTimeout(() => {
                          if (!settled) {
                            settled = true;
                            clearTimeout(connectTimeout);
                            // Optionally close the socket if you don't need it open
                            resolve();
                            window.close();
                          }
                        }, 1000); // 250ms after send, adjust if you need more time
                      } catch (err) {
                        if (!settled) {
                          settled = true;
                          clearTimeout(connectTimeout);
                          reject(err);
                        }
                      }
                    };

                    ws.onerror = (_) => {
                      if (!settled) {
                        settled = true;
                        clearTimeout(connectTimeout);
                        reject(new Error("WebSocket error"));
                      }
                      console.log(_);
                    };
                  } catch (err) {
                    reject(err as Error);
                  }
                });

              // Await the sendTokens promise — this is the blocking pause you wanted
              try {
                await sendTokens();
              } catch (err) {
                console.warn("sendTokens failed or timed out:", err);
                // continue anyway — you might still want to try the postMessage flow
              }

              // small extra wait if you want more certainty (optional)
              await new Promise((r) => setTimeout(r, 800)); // 200ms extra

              try {
                window.parent?.postMessage(
                  {
                    type: "LOGIN_SUCCESS",
                    tokens: {
                      accessToken: access_token,
                      refreshToken: refresh_token,
                    },
                  },
                  "*" // parent site (e.g. anikuro.ru)
                );
                window.close();
                return;
              } catch (error) {
                console.error("Failed to postMessage to opener:", error);
              }
            } else {
              console.error(
                "No access or refresh token found in URL parameters."
              );
              window.close();
              return;
            }
          } else {
            window.close();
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
          errorElement.innerText =
            "An network error occurred. Please try again later.";
        }
      });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-text-primary p-4">
      <div className="relative bg-foreground p-6 pt-10 rounded-lg shadow-xl w-full max-w-sm border border-border">
        <button
          onClick={closeWindow}
          className="absolute top-3 right-3 p-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-foreground-hover transition-all duration-150 ease-in-out hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close registration window"
        >
          <RiCloseLine size={20} />
        </button>

        <h2 className="text-xl font-semibold mb-2 text-center text-text-primary">
          Complete Registration
        </h2>
        <p className="text-sm text-text-secondary text-center mb-6">
          Choose a secure password for your new Yaply account.
        </p>

        <form className="space-y-5" onSubmit={handleRegistration}>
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
              placeholder="••••••••"
              className="w-full border border-border rounded-md px-3 py-2 pr-10 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 top-6 flex items-center px-3 text-text-secondary hover:text-text-primary hover:bg-foreground-hover focus:outline-none focus:ring-1 focus:ring-primary rounded-r-md transition-colors duration-150"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <RiEyeOffLine size={20} />
              ) : (
                <RiEyeLine size={20} />
              )}
            </button>
          </div>

          <div className="relative">
            <label
              htmlFor="confirm-password"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              Confirm Password
            </label>
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="••••••••"
              className="w-full border border-border rounded-md px-3 py-2 pr-10 bg-background text-text-primary placeholder-placeholder focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors duration-150"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 right-0 top-6 flex items-center px-3 text-text-secondary hover:text-text-primary hover:bg-foreground-hover focus:outline-none focus:ring-1 focus:ring-primary rounded-r-md transition-colors duration-150"
              aria-label={
                showConfirmPassword
                  ? "Hide confirmation password"
                  : "Show confirmation password"
              }
            >
              {showConfirmPassword ? (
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
            Finish Registration
          </button>
        </form>
      </div>
    </div>
  );
}
