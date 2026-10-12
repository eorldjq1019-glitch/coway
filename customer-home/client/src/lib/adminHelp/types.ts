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
