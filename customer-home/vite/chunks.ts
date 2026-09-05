export function manualChunks(id: string): string | undefined {
  if (id.includes("node_modules")) {
    // node_modules/(react|react-dom|scheduler)/
    if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id) || id.includes("wouter")) {
      return "vendor-react";
    }
    if (id.includes("@trpc") || id.includes("@tanstack")) {
      return "vendor-trpc";
    }
    if (id.includes("firebase")) {
      return "vendor-firebase";
    }
    if (id.includes("@radix-ui") || id.includes("lucide-react")) {
      return "vendor-ui";
    }
  }
  if (id.includes("locales") && id.endsWith(".json")) {
    const match = id.match(/locales[\\/]([a-z]{2})\.json/);
    if (match && match[1] !== "ko") {
      return `locale-${match[1]}`;
    }
  }
  return undefined;
}
