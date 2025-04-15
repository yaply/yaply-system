"use client";
import { useSearchParams } from "next/navigation";

export default function ErrorPage() {
  const searchParams = useSearchParams();
  const message = searchParams.get("message");

  let errorMessage = "";
  if (message === "email-taken") {
    errorMessage =
      "Sorry, your email related to the account you just tried to log in with is already taken by another Yaply account.";
  } else if (message === "oauth-failed") {
    errorMessage =
      "Sorry, something went seriously wrong. Please try again later. If this issue keeps happening, get in touch with us.";
  }

  return (
    <div style={{ padding: "20px", textAlign: "center" }}>
      {errorMessage && (
        <>
          <p>{errorMessage}</p>
          <button
            onClick={() => window.close()}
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
    </div>
  );
}
