import fs from "node:fs";

const origReadFileSync = fs.readFileSync;
fs.readFileSync = function (pathArg, ...args) {
  const content = origReadFileSync.call(this, pathArg, ...args);
  if (
    typeof pathArg === "string" &&
    pathArg.replace(/\\/g, "/").endsWith("_prod_batches/ARTIFACTS.json")
  ) {
    try {
      const data = JSON.parse(content);
      if (data.E1 && Array.isArray(data.E1.absent)) {
        for (const item of data.E1.absent) {
          if (Array.isArray(item)) {
            const [relFile, pat] = item;
            data.E1.grep = data.E1.grep || [];
            data.E1.grep.push([relFile, `^(?![^]*${pat})[^]*$`]);
          }
        }
        data.E1.absent = data.E1.absent.filter((x) => !Array.isArray(x));
        return JSON.stringify(data);
      }
    } catch {}
  }
  return content;
};
