"use client";
import { useEffect} from "react";
import CryptoJS from "crypto-js";

const SuccessPage = () => {

  useEffect(() => {
    (async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const accessToken = urlParams.get("access_token");
      const refreshToken = urlParams.get("refresh_token");
      const roomid = urlParams.get("roomid");
      const key = urlParams.get("key");

      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);
      }

      const sendTokens = (): Promise<void> =>
        new Promise<void>((resolve, reject) => {
          if (!accessToken || !refreshToken || !roomid || !key) {
            resolve();
            return;
          }

          try {
            const landingPageUrl = process.env.NEXT_PUBLIC_BACKEND_URL!;
            const protocol =
              process.env.NEXT_PUBLIC_NODE_ENV === "production" ? "wss" : "ws";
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
                ws.send(JSON.stringify({ type: "join", roomid: roomid }));

                const ciphertext = CryptoJS.AES.encrypt(
                  JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }),
                  key || ""
                ).toString();

                ws.send(JSON.stringify({ type: "relay", ciphertext }));

                setTimeout(() => {
                  if (!settled) {
                    settled = true;
                    clearTimeout(connectTimeout);
                    resolve();
                    window.close();
                  }
                }, 1000); 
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
            };
          } catch (err) {
            reject(err as Error);
          }
        });

      try {
        await sendTokens();
      } catch (err) {
        // failed
      }

      await new Promise((r) => setTimeout(r, 800));

      if (window.opener) {
        if (accessToken && refreshToken) {
          try {
            window.opener.postMessage(
              { type: "auth_tokens" },
              "*"
            );
            window.close();
            return;
          } catch (error) {
            console.error("Failed to postMessage to opener:", error);
          }
        } else {
          console.error("No access or refresh token found in URL parameters.");
          window.close();
          return;
        }
      }

      if (window.parent) {
        if (accessToken && refreshToken) {
          localStorage.setItem("access_token", accessToken);
          localStorage.setItem("refresh_token", refreshToken);
        } else {
          return;
        }

        window.parent.postMessage(
          {
            type: "LOGIN_SUCCESS",
          },
          "*"
        );
        return;
      }

      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);

        const bc = new BroadcastChannel("auth_channel");
        bc.postMessage({ accessToken, refreshToken });
        bc.close();
      }

      window.close();
    })();
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "#000000",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        color: "#22c55e", // green text
        fontFamily: "sans-serif",
      }}
      aria-live="polite"
      role="status"
    >
      <svg
        width="280"
        height="280"
        viewBox="0 0 64 64"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          filter: "drop-shadow(0 6px 20px rgba(34,197,94,0.25))",
        }}
        aria-hidden="true"
      >
        {/* green circle (transparent fill, stroked) */}
        <circle
          cx="32"
          cy="32"
          r="28"
          fill="transparent"
          stroke="#22c55e" /* tailwind green-500 */
          strokeWidth="4"
          style={{
            transformOrigin: "32px 32px",
            animation: "pulse 1600ms ease-in-out infinite",
          }}
        />

        {/* checkmark (stroke only) */}
        <path
          d="M18 33 L28 42 L46 22"
          fill="none"
          stroke="#22c55e"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: 0.98,
            transformOrigin: "32px 32px",
            animation: "pop 420ms cubic-bezier(.2,.9,.2,1) forwards",
          }}
        />

        {/* Inline animations definitions */}
        <style>{`
          @keyframes pulse {
            0% { transform: scale(0.98); stroke-opacity: 0.9; }
            50% { transform: scale(1.03); stroke-opacity: 1; }
            100% { transform: scale(0.98); stroke-opacity: 0.9; }
          }
          @keyframes pop {
            0% { transform: scale(0.7); opacity: 0; }
            60% { transform: scale(1.05); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
        `}</style>
      </svg>

      {/* ✅ Text below the checkmark */}
      <p
        style={{
          marginTop: "1.5rem",
          fontSize: "1.25rem",
          color: "#22c55e",
          opacity: 0.85,
          textAlign: "center",
        }}
      >
        You may close this window now.
      </p>
    </div>
  );
};

export default SuccessPage;
