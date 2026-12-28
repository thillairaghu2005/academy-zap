import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs"];

function resolveCandidate(basePath) {
  if (existsSync(basePath) && statSync(basePath).isFile()) {
    return pathToFileURL(basePath).href;
  }
  for (const ext of EXTENSIONS) {
    const withExt = basePath + ext;
    if (existsSync(withExt) && statSync(withExt).isFile()) {
      return pathToFileURL(withExt).href;
    }
  }
  if (existsSync(basePath) && statSync(basePath).isDirectory()) {
    for (const ext of EXTENSIONS) {
      const indexFile = path.join(basePath, `index${ext}`);
      if (existsSync(indexFile) && statSync(indexFile).isFile()) {
        return pathToFileURL(indexFile).href;
      }
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(PROJECT_ROOT, specifier.slice(2));
      const resolved = resolveCandidate(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(parentDir, specifier);
      const resolved = resolveCandidate(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});
