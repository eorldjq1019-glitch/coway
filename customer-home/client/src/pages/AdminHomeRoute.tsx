import { useContext } from "react";
import { Redirect } from "wouter";
import { lazyWithReload as lazy } from "@/lib/lazyWithReload";
import { FlagContext } from "@/contexts/FlagContext";
import { trpc } from "@/lib/trpc";
import { menuFlagKeyOf } from "@shared/adminMenuFlags";
import { buildNavFlagRecord, firstVisibleNavHref } from "@/lib/adminNavVisibility";
import { AdminLoadingScreen } from "@/components/admin/AdminLoadingScreen";
import { AdminFeatureOffNotice } from "@/components/admin/AdminFeatureOffNotice";
import { AdminProtected } from "./AdminAuth";

const AdminDashboard = lazy(() => import("./AdminDashboard"));
const HOME_FLAG = menuFlagKeyOf("/") ?? "menu_dashboard";

// MENUFLAG2: home screen switched off -> go to the first menu this user can see
function FirstMenuRedirect() {
  const isFlagEnabled = useContext(FlagContext);
  const me = trpc.admin.me.useQuery();
  if (me.isLoading) return <AdminLoadingScreen />;
  const href = firstVisibleNavHref(me.data?.role ?? "agent", me.data?.menuGrants, buildNavFlagRecord(isFlagEnabled));
  return href ? <Redirect to={href} replace /> : <AdminFeatureOffNotice />;
}

export default function AdminHomeRoute({ menuId }: { menuId: string }) {
  const isFlagEnabled = useContext(FlagContext);
  if (isFlagEnabled(HOME_FLAG)) {
    return (
      <AdminProtected menuId={menuId}>
        <AdminDashboard />
      </AdminProtected>
    );
  }
  return (
    <AdminProtected>
      <FirstMenuRedirect />
    </AdminProtected>
  );
}
