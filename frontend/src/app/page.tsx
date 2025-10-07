"use client";
import { useEffect } from "react";

export default function Home() {
  useEffect(() => {
    // Set a first-party cookie for this domain
    document.cookie = "yaply_first_party=1; path=/; secure; samesite=lax; max-age=31536000"; 
    console.log("✅ First-party cookie set for embed.yaply.chat");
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
      </div>
    </div>
  );
}
