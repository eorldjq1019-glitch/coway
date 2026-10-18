import { useRoute, Redirect } from "wouter";
import AdminShell from "./AdminShell";
import { adminPath } from "@/lib/adminPath";
import {
  isDeveloperSection,
  resolveDeveloperSection,
  DEVELOPER_SECTION_META,
} from "@/lib/developerSections";
import {
  HomeSection,
  IntegrationsSection,
  SeoSection,
  SafetySection,
  FeaturesSection,
  MonitoringSection,
} from "./AdminDeveloperSections";

export function AdminDeveloper() {
  const [, params] = useRoute<{ section?: string }>(adminPath("/developer/:section"));
  const rawSection = params?.section;

  if (rawSection && !isDeveloperSection(rawSection)) {
    return <Redirect to={adminPath("/developer/home")} replace />;
  }

  const section = resolveDeveloperSection(rawSection);
  const meta = DEVELOPER_SECTION_META[section];

  return (
    <AdminShell eyebrow="DEVELOPER" title={meta.title}>
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6 text-[var(--admin-text-main)] font-sans">
        <div className="flex flex-col gap-1 border-b pb-4 border-[var(--admin-card-border)]">
          <h1 className="text-xl font-bold tracking-tight text-[var(--admin-text-main)]">
            {meta.title}
          </h1>
          <p className="text-xs text-[var(--admin-text-muted)]">
            {meta.description}
          </p>
        </div>

        {section === "home" && <HomeSection />}
        {section === "integrations" && <IntegrationsSection />}
        {section === "seo" && <SeoSection />}
        {section === "safety" && <SafetySection />}
        {section === "features" && <FeaturesSection />}
        {section === "monitoring" && <MonitoringSection />}
      </div>
    </AdminShell>
  );
}

export default AdminDeveloper;
