import React from "react";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-white px-4">
      <div className="w-full max-w-md rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white p-8 text-center shadow-[var(--shadow-subtle)]">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-full bg-[#ffebd6] flex items-center justify-center text-[#08304c]">
            <AlertCircle className="h-8 w-8" />
          </div>
        </div>

        <h1 className="text-4xl font-bold text-slate-900 mb-2">404</h1>

        <h2 className="text-xl font-semibold text-slate-700 mb-4">
          Page Not Found
        </h2>

        <p className="text-slate-600 mb-8 leading-relaxed">
          Sorry, the page you are looking for doesn't exist.
          <br />
          It may have been moved or deleted.
        </p>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setLocation("/")}
            className="inline-flex items-center gap-2 bg-[#08304c] hover:opacity-90 text-white px-6 py-2.5 rounded-[28px] text-sm font-semibold transition-opacity cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
