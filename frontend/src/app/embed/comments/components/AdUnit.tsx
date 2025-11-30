"use client";
//import { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

export default function AdUnit() {
  /*useEffect(() => {
    try {
      if (window.adsbygoogle && window.adsbygoogle.push) {
        window.adsbygoogle.push({});
      }
    } catch (e) {
      console.error("Advertisement error:", e);
    }
  }, []);*/

  return (
      <div id="frame" style={{ width: "100%", margin: "auto", position: "relative", zIndex: 99998 }}>
        <iframe
          data-aa="2418167"
          src="//acceptable.a-ads.com/2418167/?size=Adaptive"
          style={{
            border: "0",
            padding: "0",
            width: "70%",
            height: "auto",
            overflow: "hidden",
            display: "block",
            margin: "auto",
            marginBottom: "20px"
          }}
        ></iframe>
      </div>
  );
}
