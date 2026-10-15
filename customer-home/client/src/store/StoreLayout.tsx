import React, { ReactNode } from "react";
import { useLocation } from "wouter";
import { StoreUiProvider } from "./StoreUiContext";
import { StoreHeader } from "./StoreHeader";
import { StoreMobileMenu } from "./StoreMobileMenu";
import { StoreBottomBar } from "./StoreBottomBar";
import { StoreFloatingContact } from "./StoreFloatingContact";
import { StoreConsultModal } from "./StoreConsultModal";
import { StoreCartDrawer } from "./StoreCartDrawer";
import { SiteFooter } from "@/components/home/SiteFooter";
import { useReferralAttribution } from "@/hooks/useReferralAttribution";

export function showGeneralBottomBar(location: string): boolean {
  return !location.startsWith("/product/");
}

function StoreLayoutInner({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  useReferralAttribution();

  const isReferralPath = location.startsWith("/m/");

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans relative selection:bg-[#ea580c]/20">
      {/* /m/ 경로일 때 36px 띠 자리 (내용은 ST5) */}
      {isReferralPath && (
        <aside
          className="empty:hidden h-9 w-full bg-muted/60 border-b border-border/60 flex items-center justify-center px-4 text-xs text-muted-foreground"
          aria-label="Referral Banner"
        />
      )}

      <StoreHeader />
      <StoreMobileMenu />

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 py-4 md:py-6 pb-24 md:pb-12">
        {children}
      </main>

      <div className="pb-16 md:pb-0">
        <SiteFooter />
      </div>

      {showGeneralBottomBar(location) && <StoreBottomBar />}
      <StoreFloatingContact />
      <StoreConsultModal />
      <StoreCartDrawer />
    </div>
  );
}

export function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <StoreUiProvider>
      <StoreLayoutInner>{children}</StoreLayoutInner>
    </StoreUiProvider>
  );
}
