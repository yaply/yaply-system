"use client";
import { useEffect } from "react";

export default function Home() {
  useEffect(() => {
    // Ping the API endpoint to set the test cookie
    fetch("http://localhost:4000/api/set_test_cookie?", {
      method: "GET",
      credentials: "include", // crucial to allow cookies
    })
      .then((res) => {
        if (res.ok) {
          console.log("✅ Test cookie set successfully via api.yaply.chat");
        } else {
          console.error("❌ Failed to set cookie:", res.status);
        }
      })
      .catch((err) => console.error("❌ Error pinging API:", err));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="flex flex-col items-center">
        <h1 className="text-4xl font-bold text-blue-500">
          Your connection to <code>embed.yaply.chat</code> is fine.
        </h1>
        <h2 className="text-xl font-bold text-blue-500 mt-4">
          If you&apos;re here because of troubleshooting, then proceed to the next step.
        </h2>
        <h2 className="text-xl font-bold text-blue-500 mt-4">
          <code>P.S. Test cookie was also set successfully.</code>
        </h2>
      </div>
    </div>
  );
}