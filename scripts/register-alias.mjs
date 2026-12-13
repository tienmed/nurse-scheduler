import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/cache" || specifier === "next/headers") {
      return {
        url: `node-shim:${specifier}`,
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      const subPath = specifier.slice(2);
      const candidates = [
        path.join(projectRoot, "src", `${subPath}.ts`),
        path.join(projectRoot, "src", `${subPath}.tsx`),
        path.join(projectRoot, "src", subPath, "index.ts"),
        path.join(projectRoot, "src", subPath),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const basePath = path.resolve(parentDir, specifier);
      const candidates = [
        `${basePath}.ts`,
        `${basePath}.tsx`,
        path.join(basePath, "index.ts"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "node-shim:next/cache") {
      return {
        format: "module",
        source:
          "export function revalidateTag() {}\nexport function revalidatePath() {}\nexport function unstable_cache(fn) { return fn; }\n",
        shortCircuit: true,
      };
    }
    if (url === "node-shim:next/headers") {
      return {
        format: "module",
        source:
          "export async function cookies() { return { get: () => undefined, set: () => {}, delete: () => {} }; }\nexport async function headers() { return new Headers(); }\n",
        shortCircuit: true,
      };
    }
    if (
      url.endsWith(".json") &&
      url.startsWith("file://") &&
      !url.includes("/node_modules/")
    ) {
      const raw = readFileSync(fileURLToPath(url), "utf8");
      return {
        format: "module",
        source: `export default ${raw};\n`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});
