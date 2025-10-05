"use client";
import { useEffect, useState } from "react";

const SuccessPage = () => {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const setCookiesAndClose = async () => {
      try {
        // Check if we have tokens in the URL
        const urlParams = new URLSearchParams(window.location.search);
        const tokensParam = urlParams.get('tokens');
        
        if (tokensParam) {
          // Decode and parse the tokens
          const tokens = JSON.parse(decodeURIComponent(tokensParam));
          
          // Send tokens to backend to set as httpOnly cookies
          const response = await fetch(`${BACKEND_URL}/api/auth/set-cookies`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(tokens),
          });

          if (!response.ok) {
            console.error('Failed to set cookies');
            setStatus('error');
            // Still close after a delay even if it failed
            setTimeout(() => window.close(), 2000);
            return;
          }
        }
        
        setStatus('success');
        // Small delay to ensure cookies are set before closing
        setTimeout(() => window.close(), 500);
      } catch (error) {
        console.error('Error setting cookies:', error);
        setStatus('error');
        // Close anyway after showing error briefly
        setTimeout(() => window.close(), 2000);
      }
    };

    setCookiesAndClose();
  }, [BACKEND_URL]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-text-secondary">Completing login...</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <svg className="w-12 h-12 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          <p className="text-text-secondary mt-4">Failed to log in. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <svg className="w-12 h-12 mx-auto text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <p className="text-text-secondary mt-4">Success! You are now logged in.</p>
      </div>
    </div>
  );
};

export default SuccessPage;
