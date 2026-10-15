import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import {
  getCartLines,
  addLine,
  removeLine,
  clearCart,
  StoreCartLine,
  StoreCartLineInput,
} from "./storeCart";

export interface OpenConsultOptions {
  intent?: "consult" | "apply" | "purchase";
  items?: Array<{ productId: string; variantId?: string; term?: any; careType?: any }>;
  monthlyTotal?: number;
  productName?: string;
  categorySlug?: string;
}

interface StoreUiContextType {
  isConsultOpen: boolean;
  consultOptions: OpenConsultOptions | null;
  openConsult: (options?: OpenConsultOptions) => void;
  closeConsult: () => void;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  cartLines: StoreCartLine[];
  cartCount: number;
  addToCart: (line: StoreCartLineInput) => { added: boolean };
  removeFromCart: (target: number | StoreCartLineInput) => void;
  emptyCart: () => void;
  refreshCart: () => void;
  isMobileMenuOpen: boolean;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
}

const StoreUiContext = createContext<StoreUiContextType | null>(null);

export function StoreUiProvider({ children }: { children: ReactNode }) {
  const [isConsultOpen, setIsConsultOpen] = useState(false);
  const [consultOptions, setConsultOptions] = useState<OpenConsultOptions | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [cartLines, setCartLines] = useState<StoreCartLine[]>([]);

  const refreshCart = () => {
    setCartLines(getCartLines());
  };

  useEffect(() => {
    refreshCart();
  }, []);

  const openConsult = (options?: OpenConsultOptions) => {
    setConsultOptions(options || null);
    setIsConsultOpen(true);
  };

  const closeConsult = () => {
    setIsConsultOpen(false);
    setConsultOptions(null);
  };

  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);

  const openMobileMenu = () => setIsMobileMenuOpen(true);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleAddToCart = (line: StoreCartLineInput) => {
    const res = addLine(line);
    refreshCart();
    return res;
  };

  const handleRemoveFromCart = (target: number | StoreCartLineInput) => {
    removeLine(target);
    refreshCart();
  };

  const handleEmptyCart = () => {
    clearCart();
    refreshCart();
  };

  return (
    <StoreUiContext.Provider
      value={{
        isConsultOpen,
        consultOptions,
        openConsult,
        closeConsult,
        isCartOpen,
        openCart,
        closeCart,
        cartLines,
        cartCount: cartLines.length,
        addToCart: handleAddToCart,
        removeFromCart: handleRemoveFromCart,
        emptyCart: handleEmptyCart,
        refreshCart,
        isMobileMenuOpen,
        openMobileMenu,
        closeMobileMenu,
      }}
    >
      {children}
    </StoreUiContext.Provider>
  );
}

export function useStoreUi() {
  const ctx = useContext(StoreUiContext);
  if (!ctx) {
    throw new Error("useStoreUi must be used within StoreUiProvider");
  }
  return ctx;
}
