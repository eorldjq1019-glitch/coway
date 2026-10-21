import React from "react";

interface MaintenanceScreenProps {
  role?: string;
  isAdmin?: boolean;
}

export function MaintenanceScreen({ role, isAdmin }: MaintenanceScreenProps) {
  const showAdminNotice = Boolean(isAdmin || (role && role !== "super_admin"));

  return (
    <main
      data-testid="maintenance-screen"
      className="min-h-screen w-full flex flex-col items-center justify-center bg-[#111111] text-white px-6 py-12 text-center select-none"
    >
      <div className="max-w-md w-full flex flex-col items-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#1e1e1e] flex items-center justify-center border border-[#2a2a2a] mb-2">
          <svg
            className="w-8 h-8 text-[#a3a3a3]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          현재 점검 중입니다
        </h1>

        <p className="text-[#a3a3a3] text-base leading-relaxed">
          잠시 후 다시 접속해 주세요.
        </p>

        {showAdminNotice && (
          <p
            data-testid="maintenance-admin-notice"
            className="text-xs text-[#737373] pt-4 border-t border-[#262626] w-full"
          >
            개발자가 점검을 해제하면 다시 이용할 수 있습니다.
          </p>
        )}
      </div>
    </main>
  );
}

export default MaintenanceScreen;
