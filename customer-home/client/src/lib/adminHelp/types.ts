export type Role =
  | "agent"
  | "manager"
  | "branch_manager"
  | "president"
  | "super_admin";

export interface HelpLine {
  text: string;
  minRole?: Role;
}

export interface ScreenHelp {
  /** ADMIN_BASE 를 뺀 뒷부분 ("/" 또는 "/products" 등) */
  route: string;
  summary: string;
  tasks: HelpLine[];
  cautions?: HelpLine[];
  sourceFiles: string[];
  sourceHash: string;
  reviewedAt: string;
}

export interface ActionHelp {
  id: string;
  /** ADMIN_BASE 를 뺀 뒷부분 ("/" 또는 "/products" 등) */
  route: string;
  title: string;
  result: string;
  reversible: boolean;
  who?: Role;
  disabledReason?: string;
  sourceFiles: string[];
  sourceHash: string;
  reviewedAt: string;
}
