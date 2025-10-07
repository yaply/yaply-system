"use client";
import { useEffect } from "react";

const SuccessPage = () => {
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get("access_token");
    const refreshToken = urlParams.get("refresh_token");

    console.log("Window.parent:", window.opener);

    // opened from our side
    if (window.opener) {
      if (accessToken && refreshToken) {
        try {
          window.opener?.postMessage(
            { type: "auth_tokens", accessToken, refreshToken },
            "*" // parent site (e.g. anikuro.ru)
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
        } else { return }

        window.parent.postMessage(
          {
              type: "LOGIN_SUCCESS",
              tokens: { accessToken, refreshToken }
          },
          "*" // parent origin — can tighten to specific domain
        );
      return;
    }

    if (accessToken && refreshToken) {
      try {
        window.opener?.postMessage(
          { type: "auth_tokens", accessToken, refreshToken },
          "*" // parent site (e.g. anikuro.ru)
        );
      } catch (error) {
        console.error("Failed to postMessage to opener:", error);
      }
    } 
    if (accessToken && refreshToken) {
      // Store tokens in localStorage for the iframe (popup shares iframe origin)
      localStorage.setItem("access_token", accessToken);
      localStorage.setItem("refresh_token", refreshToken);

      // Send via BroadcastChannel to the parent iframe
      const bc = new BroadcastChannel("auth_channel");
      console.log("Broadcasting tokens to parent iframe:", { accessToken, refreshToken });
      bc.postMessage({ accessToken, refreshToken });
      // check if postMessage was successful
      console.log("Tokens broadcasted via BroadcastChannel");
      bc.close();
    }

    window.close();
  }, []);

  return null;
};

export default SuccessPage;
