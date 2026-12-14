import Module from "node:module";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";

const originalJsLoader = Module._extensions[".js"];

Module._extensions[".ts"] = function (module, filename) {
  const source = readFileSync(filename, "utf8");
  const { outputText } = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.CommonJS,
      target: ScriptTarget.ES2020,
      jsx: ModuleKind.CommonJS,
      esModuleInterop: true,
    },
    fileName: path.basename(filename),
  });

  module._compile(outputText, filename);
};

Module._extensions[".tsx"] = Module._extensions[".ts"];
Module._extensions[".js"] = function (module, filename) {
  if (filename.endsWith(".ts")) {
    return Module._extensions[".ts"](module, filename);
  }

  return originalJsLoader(module, filename);
};

// The app imports through the «@/» alias from tsconfig (src/…); without this every test that reaches
// such an import failed before running a single check.
const srcRoot = path.join(process.cwd(), "src");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) {
    request = path.join(srcRoot, request.slice(2));
  }
  // As the app's bundler does, «./cases» means cases.ts even when cases.json lies next to it.
  const parent = rest[0]?.filename;
  const base = path.isAbsolute(request) ? request : request.startsWith(".") && parent ? path.resolve(path.dirname(parent), request) : null;
  if (base && !path.extname(base) && existsSync(`${base}.ts`)) request = `${base}.ts`;
  return originalResolve.call(this, request, ...rest);
};
