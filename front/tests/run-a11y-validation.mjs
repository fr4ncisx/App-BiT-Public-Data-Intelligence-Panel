import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const frontRoot = resolve(scriptDirectory, "..");
const temporaryRoot = await mkdtemp(resolve(frontRoot, ".a11y-validation-"));
const temporaryRelativePath = relative(frontRoot, temporaryRoot);

if (
  !isAbsolute(frontRoot) ||
  !temporaryRelativePath ||
  temporaryRelativePath.startsWith(`..${sep}`) ||
  temporaryRelativePath === ".."
) {
  throw new Error("La carpeta temporal de validación quedó fuera del frontend.");
}

const excludedNames = new Set([
  ".git",
  ".next",
  "node_modules",
  "out",
  "playwright-report",
  "test-results",
]);

let serverProcess;

function run(command, args, options = {}) {
  return new Promise((resolveExit, rejectExit) => {
    const child = spawn(command, args, { stdio: "inherit", ...options });
    child.once("error", rejectExit);
    child.once("exit", (code, signal) => {
      if (code === 0) resolveExit();
      else rejectExit(new Error(`${command} terminó con código ${code ?? signal}.`));
    });
  });
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The static server is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error("El servidor estático no respondió dentro del tiempo esperado.");
}

try {
  const topLevelEntries = await readdir(frontRoot, { withFileTypes: true });
  for (const entry of topLevelEntries) {
    if (
      excludedNames.has(entry.name) ||
      entry.name.startsWith(".a11y-validation-") ||
      entry.name.toLowerCase().startsWith(".env")
    ) {
      continue;
    }
    const sourcePath = resolve(frontRoot, entry.name);
    const destinationPath = resolve(temporaryRoot, entry.name);
    await cp(sourcePath, destinationPath, {
      recursive: true,
      filter(candidatePath) {
        const relativePath = relative(sourcePath, candidatePath);
        if (!relativePath) return true;
        const segments = relativePath.split(sep);
        if (segments.some((segment) => excludedNames.has(segment) || segment.startsWith(".a11y-validation-"))) return false;
        if (segments.some((segment) => segment.toLowerCase().startsWith(".env"))) return false;
        return true;
      },
    });
  }

  const nextCli = resolve(frontRoot, "node_modules/next/dist/bin/next");
  const playwrightCli = resolve(frontRoot, "node_modules/@playwright/test/cli.js");
  const browserCandidates = [
    resolve(process.env.ProgramFiles ?? "C:/Program Files", "Google/Chrome/Application/chrome.exe"),
    resolve(process.env["ProgramFiles(x86)"] ?? "C:/Program Files (x86)", "Google/Chrome/Application/chrome.exe"),
    resolve(process.env.ProgramFiles ?? "C:/Program Files", "Microsoft/Edge/Application/msedge.exe"),
    resolve(process.env["ProgramFiles(x86)"] ?? "C:/Program Files (x86)", "Microsoft/Edge/Application/msedge.exe"),
  ];
  const systemBrowser = browserCandidates.find((candidate) => existsSync(candidate));
  const safeEnvironment = {
    PATH: process.env.PATH,
    Path: process.env.Path,
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    CI: "1",
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    ...(systemBrowser ? { A11Y_CHROME_PATH: systemBrowser } : {}),
  };

  await run(process.execPath, [nextCli, "build"], { cwd: temporaryRoot, env: safeEnvironment });

  serverProcess = spawn(process.execPath, [resolve(temporaryRoot, "tests/static-server.mjs")], {
    cwd: temporaryRoot,
    env: {
      ...safeEnvironment,
      A11Y_STATIC_ROOT: resolve(temporaryRoot, "out"),
      A11Y_PORT: "3000",
    },
    stdio: "inherit",
  });
  await waitForServer("http://127.0.0.1:3000/");

  await run(process.execPath, [playwrightCli, "test", "--config=playwright.config.ts", "--project=chromium", "--retries=0"], {
    cwd: temporaryRoot,
    env: safeEnvironment,
  });
} finally {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    await new Promise((resolveClose) => serverProcess.once("exit", resolveClose));
  }
  await rm(temporaryRoot, { recursive: true, force: true });
}
