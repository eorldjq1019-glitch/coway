export type LeadFilterInput = {
  name: string;
  phone: string;
  status: string;
  priority: string;
  assigneeName?: string | null;
  referralCode?: string | null;
};

export function filterLeads<T extends LeadFilterInput>(leads: T[], query: string, status: string, priority: string) {
  const normalizedQuery = query.trim().toLowerCase();
  return leads.filter((lead) => {
    const matchesQuery = !normalizedQuery || [lead.name, lead.phone, lead.assigneeName, lead.referralCode].filter(Boolean).join(" ").toLowerCase().includes(normalizedQuery);
    return matchesQuery && (status === "all" || lead.status === status) && (priority === "all" || lead.priority === priority);
  });
}
