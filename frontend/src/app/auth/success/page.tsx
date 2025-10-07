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

      // If we already have tokens in URL store them immediately.
      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);
      }

      // sendTokens returns a Promise that resolves when the WS onopen has sent the messages.
      const sendTokens = (): Promise<void> =>
        new Promise<void>((resolve, reject) => {
          if (!accessToken || !refreshToken || !roomid || !key) {
            // nothing to send
            resolve();
            return;
          }

          try {
            const landingPageUrl = process.env.NEXT_PUBLIC_BACKEND_URL!; // e.g. "https://example.com"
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
                // Join the room (use property name your server expects: roomId)
                ws.send(JSON.stringify({ type: "join", roomid: roomid }));

                const ciphertext = CryptoJS.AES.encrypt(
                  JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }),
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

      // --- now run the rest of your script (postMessage, broadcastchannel, etc) ---
      // Note: keep window.opener/parent checks here and only close the window at the end.

      if (window.opener) {
        if (accessToken && refreshToken) {
          try {
            window.opener.postMessage(
              { type: "auth_tokens", accessToken, refreshToken },
              "*" // tighten this in production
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
            tokens: { accessToken, refreshToken },
          },
          "*" // parent origin — can tighten to specific domain
        );
        return;
      }

      // fallback BroadcastChannel + localStorage
      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);

        const bc = new BroadcastChannel("auth_channel");
        bc.postMessage({ accessToken, refreshToken });
        bc.close();
      }

      // close the window at the very end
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
