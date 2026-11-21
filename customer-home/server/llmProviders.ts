export const LLM_PROVIDER_IDS = [
  "gemini",
  "openai",
  "anthropic",
  "deepseek",
  "xai",
  "mistral",
  "groq",
  "openrouter",
  "upstage",
] as const;

export type LlmProviderId = (typeof LLM_PROVIDER_IDS)[number];
type LlmAuth = "goog" | "anthropic" | "bearer";

export const LLM_PROVIDERS: ReadonlyArray<{
  id: LlmProviderId;
  name: string;
  placeholder: string;
  testUrl: string;
  auth: LlmAuth;
}> = [
  { id: "gemini", name: "Google Gemini", placeholder: "AIzaSy...", testUrl: "https://generativelanguage.googleapis.com/v1beta/models", auth: "goog" },
  { id: "openai", name: "OpenAI", placeholder: "sk-proj-...", testUrl: "https://api.openai.com/v1/models", auth: "bearer" },
  { id: "anthropic", name: "Anthropic Claude", placeholder: "sk-ant-...", testUrl: "https://api.anthropic.com/v1/models", auth: "anthropic" },
  { id: "deepseek", name: "DeepSeek", placeholder: "sk-...", testUrl: "https://api.deepseek.com/models", auth: "bearer" },
  { id: "xai", name: "xAI Grok", placeholder: "xai-...", testUrl: "https://api.x.ai/v1/models", auth: "bearer" },
  { id: "mistral", name: "Mistral", placeholder: "Mistral API 키", testUrl: "https://api.mistral.ai/v1/models", auth: "bearer" },
  { id: "groq", name: "Groq", placeholder: "gsk_...", testUrl: "https://api.groq.com/openai/v1/models", auth: "bearer" },
  { id: "openrouter", name: "OpenRouter", placeholder: "sk-or-v1-...", testUrl: "https://openrouter.ai/api/v1/key", auth: "bearer" },
  { id: "upstage", name: "Upstage Solar", placeholder: "up_...", testUrl: "https://api.upstage.ai/v1/models", auth: "bearer" },
];

export function llmAuthHeaders(auth: LlmAuth, key: string): Record<string, string> {
  if (auth === "goog") return { "Content-Type": "application/json", "x-goog-api-key": key };
  if (auth === "anthropic") return { "x-api-key": key, "anthropic-version": "2023-06-01" };
  return { Authorization: `Bearer ${key}` };
}
