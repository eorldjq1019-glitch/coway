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

        <h1 className="text-4xl font-extrabold text-[#08304c] mb-2 font-display">404</h1>

        <h2 className="text-lg font-bold text-[#08304c] mb-3">
          페이지를 찾을 수 없습니다
        </h2>

        <p className="text-sm text-[#797979] mb-6 leading-relaxed">
          요청하신 페이지가 존재하지 않거나 주소가 변경되었을 수 있습니다.
        </p>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setLocation("/")}
            className="inline-flex items-center gap-2 bg-[#08304c] hover:opacity-90 text-white px-6 py-2.5 rounded-[28px] text-sm font-semibold transition-opacity cursor-pointer"
          >
            <Home className="w-4 h-4" />
            홈으로 이동
          </button>
        </div>
      </div>
    </div>
  );
}
