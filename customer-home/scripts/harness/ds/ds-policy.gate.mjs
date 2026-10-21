import { checkDsPolicy } from "../../db/ds-policy.mjs";

export const name = "ds-policy (저장소 이중화 등급표)";

export async function run(baseDir) {
  const res = checkDsPolicy(baseDir);
  return {
    name,
    pass: res.pass,
    error: res.error,
  };
}
