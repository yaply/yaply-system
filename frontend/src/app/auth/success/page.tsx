"use client";
import { useEffect } from "react";

const SuccessPage = () => {
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get('access_token');
    const refreshToken = urlParams.get('refresh_token');

    if (accessToken && refreshToken) {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);

      // Verify
      const storedAccess = localStorage.getItem('access_token');
      const storedRefresh = localStorage.getItem('refresh_token');

      if (storedAccess === accessToken && storedRefresh === refreshToken) {
        console.log('✅ Tokens successfully saved in localStorage');
      } else {
        console.error('❌ Tokens failed to save properly', { storedAccess, storedRefresh });
      }
    } else {
      console.warn('Access token or refresh token missing:', { accessToken, refreshToken });
    }

    //window.close();
  }, []);

  return null;
};

export default SuccessPage;
