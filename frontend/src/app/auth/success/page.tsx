"use client";
import { useEffect } from "react";

const SuccessPage = () => {
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get("access_token");
    const refreshToken = urlParams.get("refresh_token");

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

      // Close popup
      //window.close();
    }
  }, []);

  return null;
};

export default SuccessPage;
