"use client";
import { useEffect } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaDiscord, FaFacebook } from "react-icons/fa";

export default function LoginPopup() {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;

  useEffect(() => {
    window.document.title = "Login | Yaply";
  }, []);

  const closeWindow = () => {
    window.close();
  };

  const handleOAuthLogin = (provider: string) => {
    // send a post request to BACKEND_URL/api/auth/login
    // containing email and password field
    // check request, if OK it willreturn 2 cookies that it sets.
    // if its OK, close window like ive done in the code before
    // if not, display error, say try again later

    window.location.href = `${BACKEND_URL}/api/auth/oauth/${provider}`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const password = (document.querySelector("#password") as HTMLInputElement)
      ?.value;
    const confirm_password = (
      document.querySelector("#confirm-password") as HTMLInputElement
    )?.value;

    if (!password || !confirm_password) {
      const error_ = document.querySelector("#error") as HTMLInputElement;
      error_.innerText = "Please fill in all fields.";
      return;
    }

    if (password !== confirm_password) {
      const error_ = document.querySelector("#error") as HTMLInputElement;
      error_.innerText = "Passwords do not match.";
      return;
    }

    // basic password validation
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/; // At least 8 characters, at least one letter and one number
    if (!passwordRegex.test(password)) {
      const error_ = document.querySelector("#error") as HTMLInputElement;
      error_.innerText =
        "Password must be at least 8 characters long and contain at least one letter and one number.";
      return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get("token");

    if (!token) {
      const error_p = document.querySelector("#error") as HTMLInputElement;
      error_p.innerText = "Missing token. Please try again.";
      return;
    }

    fetch(`${BACKEND_URL}/api/auth/oauth/finish`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token, password }),
    })
      .then(async (response) => {
        if (response.ok) {
          closeWindow();
        } else {
          const error = await response.json();
          const error_p = document.querySelector("#error") as HTMLInputElement;
          error_p.innerText =
            error.message || "An error occurred. Please try again later.";
        }
      })
      .catch(() => {
        const error_p = document.querySelector("#error") as HTMLInputElement;
        error_p.innerText = "An error occurred. Please try again later.";
      });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
        <h2 className="text-xl font-bold mb-4 text-center">
          You're almost there
        </h2>

        <p>Please choose a secure password for your account.</p>
        <form className="space-y-4">
          <input
            type="password"
            placeholder="Password"
            className="w-full border rounded px-3 py-2"
            id="password"
          />
          <input
            type="password"
            placeholder="Confirm Password"
            className="w-full border rounded px-3 py-2"
            id="confirm-password"
          />

          <p className="text-red-500 text-sm" id="error"></p>

          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
            onClick={(e) => handleLogin(e)}
          >
            Finish
          </button>
        </form>

        <button
          onClick={closeWindow}
          className="mt-6 text-sm text-gray-500 hover:text-gray-700 underline block text-center"
        >
          Close
        </button>
      </div>
    </div>
  );
}
