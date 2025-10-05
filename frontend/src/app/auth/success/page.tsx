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
          <p className="text-red-500">Something went wrong. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <p className="text-green-500">Login successful! You can close this window.</p>
      </div>
    </div>
  );
};

export default SuccessPage;
