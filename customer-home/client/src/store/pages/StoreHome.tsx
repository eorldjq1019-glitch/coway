import React from "react";
import { STORE_HOME_TITLE } from "@shared/storeTitles";
import { StoreLayout } from "../StoreLayout";
import { StoreHomeContent } from "../StoreHomeContent";
import { useStoreTitle } from "../useStoreTitle";

export function StoreHome() {
  useStoreTitle(STORE_HOME_TITLE);

  return (
    <StoreLayout>
      <StoreHomeContent />
    </StoreLayout>
  );
}

export default StoreHome;
