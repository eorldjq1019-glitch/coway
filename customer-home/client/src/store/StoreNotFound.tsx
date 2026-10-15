import React from "react";
import { Link } from "wouter";
import { AlertCircle, Home } from "lucide-react";
import { STORE_TEXT } from "./storeTexts";

export const STORE_HOME_PATH = "/store";

export function StoreNotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4 py-16">
      <div className="w-16 h-16 rounded-full bg-muted/60 border border-border flex items-center justify-center mb-6 text-muted-foreground">
        <AlertCircle className="w-8 h-8" />
      </div>
      <h1 className="text-2xl font-bold text-foreground mb-2">
        {STORE_TEXT.notFoundTitle}
      </h1>
      <p className="text-sm text-muted-foreground max-w-md mb-8">
        {STORE_TEXT.notFoundDesc}
      </p>
      <Link
        href={STORE_HOME_PATH}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 min-h-[44px]"
      >
        <Home className="w-4 h-4" />
        <span>{STORE_TEXT.goHome}</span>
      </Link>
    </div>
  );
}

export default StoreNotFound;
