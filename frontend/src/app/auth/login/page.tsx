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
    window.location.href = `${BACKEND_URL}/api/auth/oauth/${provider}`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (
      document.querySelector('input[type="email"]') as HTMLInputElement
    )?.value;
    const password = (
      document.querySelector('input[type="password"]') as HTMLInputElement
    )?.value;

    if (!email || !password) {
      const error_ = document.querySelector("#error") as HTMLInputElement;
      error_.innerText = "Please fill in all fields.";
      return;
    }

    fetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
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
        <h2 className="text-xl font-bold mb-4 text-center">Login</h2>

        <form className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            className="w-full border rounded px-3 py-2"
          />
          <input
            type="password"
            placeholder="Password"
            className="w-full border rounded px-3 py-2"
          />

          <p className="text-red-500 text-sm" id="error"></p>

          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
            onClick={(e) => handleLogin(e)}
          >
            Login
          </button>
        </form>

        <div className="my-6 flex items-center justify-center gap-2">
          <div className="h-px bg-gray-300 flex-1" />
          <span className="text-sm text-gray-400">OR</span>
          <div className="h-px bg-gray-300 flex-1" />
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleOAuthLogin("google")}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 py-2 rounded hover:bg-gray-50"
          >
            <FcGoogle size={20} />
            <span>Continue with Google</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("discord")}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 py-2 rounded hover:bg-gray-50"
          >
            <FaDiscord size={20} className="text-indigo-600" />
            <span>Continue with Discord</span>
          </button>
          <button
            onClick={() => handleOAuthLogin("facebook")}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 py-2 rounded hover:bg-gray-50"
          >
            <FaFacebook size={20} className="text-blue-600" />
            <span>Continue with Facebook</span>
          </button>
        </div>

        <div>
          <p>
            Don't have an account?{" "}
            <a href="/auth/register" className="text-blue-600 hover:underline">
              Register
            </a>
          </p>
        </div>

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
