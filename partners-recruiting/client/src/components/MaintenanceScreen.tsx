import React from "react";
import { AlertCircle } from "lucide-react";

export function MaintenanceScreen() {
  return (
    <main
      data-testid="maintenance-screen"
      className="min-h-screen w-full flex items-center justify-center bg-background px-4 text-center select-none"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-[var(--shadow-subtle)] space-y-4">
        <div className="flex justify-center mb-2">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-foreground">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
          </div>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          현재 점검 중입니다
        </h1>

        <p className="text-muted-foreground text-base leading-relaxed">
          잠시 후 다시 접속해 주세요.
        </p>
      </div>
    </main>
  );
}

export default MaintenanceScreen;
