// Fails when a server route is missing from docs/openapi.yaml, or the reverse.
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const routes = new Set();
for (const [, base, name] of read("server/app.ts").matchAll(/app\.use\("\/api(\/\w+)", (\w+)Router\)/g)) {
    for (const [, method, path] of read(`server/routes/${name}Routes.ts`).matchAll(/Router\.(get|post|put|patch|delete)\(["']([^"']+)["']/g)) {
        routes.add(`${method} ${base}${path === "/" ? "" : path.replace(/:(\w+)/g, "{$1}")}`);
    }
}
const documented = new Set();
let path = "";
for (const line of read("docs/openapi.yaml").split(/\r?\n/)) {
    if (line === "components:") break;
    path = line.match(/^ {2}(\/\S*):$/)?.[1] ?? path;
    const method = line.match(/^ {4}(get|post|put|patch|delete):$/)?.[1];
    if (method) documented.add(`${method} ${path}`);
}
const missing = [...routes].filter((r) => !documented.has(r));
const extra = [...documented].filter((r) => !routes.has(r));
if (missing.length || extra.length || !routes.size) {
    console.error("API reference is out of date.", { missing, extra });
    process.exit(1);
}
console.log(`API reference covers all ${routes.size} endpoints.`);
