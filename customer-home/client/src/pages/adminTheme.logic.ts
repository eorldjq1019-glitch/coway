export type AdminTheme = "light" | "dark";

export function resolveAdminTheme(saved: string | null): AdminTheme {
  if (saved === "dark" || saved === "green") {
    return "dark";
  }
  return "light";
}

export function nextAdminTheme(current: AdminTheme): AdminTheme {
  return current === "dark" ? "light" : "dark";
}
