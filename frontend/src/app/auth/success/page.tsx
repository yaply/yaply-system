"use client";
import { useEffect } from "react";

const SuccessPage = () => {
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get("access_token");
    const refreshToken = urlParams.get("refresh_token");

    if (accessToken && refreshToken) {
      // Store tokens in localStorage for the iframe (popup shares iframe origin)
      localStorage.setItem("access_token", accessToken);
      localStorage.setItem("refresh_token", refreshToken);

      // Send via BroadcastChannel to the parent iframe
      const bc = new BroadcastChannel("auth_channel");
      bc.postMessage({ accessToken, refreshToken });
      bc.close();

      // Close popup
      window.close();
    }
  }, []);

  return null;
};

export default SuccessPage;
