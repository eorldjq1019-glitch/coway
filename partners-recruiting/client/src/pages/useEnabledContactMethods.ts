import { useEffect, useMemo } from "react";

export const contactMethodOptions = [
  { value: "전화", caption: "전화로 안내받기" },
  { value: "문자 메시지", caption: "문자로 안내받기" },
  { value: "카카오톡", caption: "카카오톡으로 안내받기" },
] as const;

export type ContactMethod = (typeof contactMethodOptions)[number]["value"];

interface UseEnabledContactMethodsProps {
  configContactMethods?: string[] | null;
  preferredContactMethod: ContactMethod | "";
  setPreferredContactMethod: (method: ContactMethod | "") => void;
}

export function useEnabledContactMethods({
  configContactMethods,
  preferredContactMethod,
  setPreferredContactMethod,
}: UseEnabledContactMethodsProps) {
  const enabledMethods = useMemo<ContactMethod[]>(() => {
    if (Array.isArray(configContactMethods) && configContactMethods.length > 0) {
      const filtered = contactMethodOptions
        .map((o) => o.value)
        .filter((val) => configContactMethods.includes(val));
      if (filtered.length > 0) return filtered;
    }
    return contactMethodOptions.map((o) => o.value);
  }, [configContactMethods]);

  const visibleOptions = useMemo(() => {
    return contactMethodOptions.filter((o) => enabledMethods.includes(o.value));
  }, [enabledMethods]);

  useEffect(() => {
    if (visibleOptions.length === 1) {
      if (preferredContactMethod !== visibleOptions[0].value) {
        setPreferredContactMethod(visibleOptions[0].value);
      }
    } else if (preferredContactMethod && !enabledMethods.includes(preferredContactMethod as ContactMethod)) {
      setPreferredContactMethod("");
    }
  }, [enabledMethods, visibleOptions, preferredContactMethod, setPreferredContactMethod]);

  return { visibleOptions, enabledMethods };
}
