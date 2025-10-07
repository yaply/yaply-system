"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ErrorContent() {
  const searchParams = useSearchParams();
  const message = searchParams.get("message");

  const closeWindow = () => {
    if (window.parent !== window) {
      // We're inside an iframe
      window.parent.postMessage(
          {
          type: "CANCEL_LOGIN",
          },
          "*"
      );
      return;
    }

    window.close();
  };

  let errorMessage = "";
  if (message === "email-taken") {
    errorMessage =
      "Sorry, your email related to the account you just tried to log in with is already taken by another Yaply account.";
  } else if (message === "oauth-failed") {
    errorMessage =
      "Sorry, something went seriously wrong. Please try again later. If this issue keeps happening, get in touch with us.";
  }

  return (
    <>
      {errorMessage && (
        <>
          <p>{errorMessage}</p>
          <button
            onClick={() => closeWindow()}
            style={{
              marginTop: "20px",
              padding: "10px 20px",
              backgroundColor: "#0070f3",
              color: "#fff",
              border: "none",
              borderRadius: "5px",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </>
      )}
    </>
  );
}

export default function ErrorPage() {
  return (
    <div style={{ padding: "20px", textAlign: "center" }}>
      <Suspense fallback={<div>Loading...</div>}>
        <ErrorContent />
      </Suspense>
    </div>
  );
}
