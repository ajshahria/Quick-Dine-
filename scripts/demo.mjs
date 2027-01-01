// One-command local copy: installs, builds and runs QuickDine with a temporary database and sample data.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const options = (folder) => ({ cwd: `${root}${folder}`, stdio: "inherit", shell: true });

for (const folder of ["server", "client"]) {
    if (existsSync(`${root}${folder}/node_modules`)) continue;
    console.log(`Installing ${folder} packages...`);
    if (spawnSync("npm ci", options(folder)).status !== 0) process.exit(1);
}
if (spawnSync("npm run build", options("server")).status !== 0) process.exit(1);

console.log("Starting the API. The first run also downloads a temporary MongoDB, which can take a few minutes.");
const children = [
    spawn("node scripts/dev-test-server.mjs", { ...options("server"), env: { ...process.env, DEMO_MODE: "true", PORT: "4180", FRONTEND_ORIGINS: "http://localhost:4173,http://127.0.0.1:4173" } }),
    spawn("npm run dev -- --port 4173 --strictPort", { ...options("client"), env: { ...process.env, API_PORT: "4180" } }),
];
let stopping = false;
const stop = (code) => {
    if (stopping) return;
    stopping = true;
    for (const child of children) {
        // On Windows, ending the shell leaves its programs running, so end the whole tree.
        if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        else child.kill("SIGTERM");
    }
    process.exit(code);
};
for (const child of children) child.on("exit", (code) => stop(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
