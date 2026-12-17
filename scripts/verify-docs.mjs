import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(process.argv[2] ?? path.join(scriptDir, ".."));
const require = createRequire(path.join(repo, "frontend", "package.json"));
const yaml = require("js-yaml");
const read = (relativePath) => fs.readFileSync(path.join(repo, relativePath), "utf8");
const problems = [];

// ---- OpenAPI ----
const doc = yaml.load(read("docs/openapi.yaml"));
if (!doc.openapi?.startsWith("3.")) problems.push("openapi version missing");
const refs = new Set();
const walk = (value) => {
  if (!value || typeof value !== "object") return;
  if (typeof value.$ref === "string") refs.add(value.$ref);
  for (const child of Object.values(value)) walk(child);
};
walk(doc);
for (const ref of refs) {
  const match = ref.match(/^#\/components\/([^/]+)\/(.+)$/);
  if (!match) {
    problems.push(`unparseable ref ${ref}`);
    continue;
  }
  if (!doc.components?.[match[1]]?.[match[2]]) problems.push(`unresolved ref ${ref}`);
}

const operations = new Set();
const apiOperations = new Set();
for (const [route, item] of Object.entries(doc.paths ?? {})) {
  for (const method of ["get", "post", "put", "delete"]) {
    const operation = item[method];
    if (!operation) continue;
    const key = `${method.toUpperCase()} ${route}`;
    operations.add(key);
    if (route.startsWith("/api/")) apiOperations.add(key);
    if (!operation.summary) problems.push(`missing summary: ${key}`);
    if (!operation.tags?.length) problems.push(`missing tag: ${key}`);
    if (!operation.responses || !Object.keys(operation.responses).length) {
      problems.push(`missing responses: ${key}`);
    }
  }
}

const controllers = [
  "auth/AuthController.java",
  "category/CategoryController.java",
  "supplier/SupplierController.java",
  "product/ProductController.java",
  "stock/StockMovementController.java",
  "dashboard/DashboardController.java",
  "analytics/AnalyticsController.java",
  "notification/NotificationController.java",
  "report/ReportController.java",
  "forecast/ForecastController.java",
  "admin/DemoResetController.java",
  "admin/AdminMonitorController.java",
];
const controllerOperations = new Set();
for (const controller of controllers) {
  const source = read(`backend/src/main/java/com/imd/inventory/${controller}`);
  const base = source.match(/@RequestMapping\("([^"]+)"\)/)?.[1];
  if (!base) {
    problems.push(`missing class-level @RequestMapping in ${controller}`);
    continue;
  }
  const mapping = /@(Get|Post|Put|Delete)Mapping(?:\((?:path\s*=\s*|value\s*=\s*)?"([^"]*)"[^)]*\))?/g;
  let match;
  while ((match = mapping.exec(source))) {
    controllerOperations.add(`${match[1].toUpperCase()} ${base}${match[2] ?? ""}`);
  }
}
const normalize = (value) => value.replace(/\{[^}]+\}/g, "{}");
const normalizedControllerOps = new Set([...controllerOperations].map(normalize));
const normalizedApiOps = new Set([...apiOperations].map(normalize));
for (const operation of normalizedControllerOps) {
  if (!normalizedApiOps.has(operation)) problems.push(`undocumented controller op ${operation}`);
}
for (const operation of normalizedApiOps) {
  if (!normalizedControllerOps.has(operation)) {
    problems.push(`documented API op not in controllers ${operation}`);
  }
}
if (!operations.has("GET /actuator/health")) problems.push("health missing");
if (!operations.has("GET /actuator/info")) problems.push("info missing");

// ---- Postman ----
const collection = JSON.parse(read("docs/MCS313.postman_collection.json"));
if (!collection.info?.schema?.includes("v2.1.0")) problems.push("postman schema not v2.1");
const variables = new Set((collection.variable ?? []).map((variable) => variable.key));
const usedVariables = new Set();
let requests = 0;
let scripts = 0;
for (const folder of collection.item ?? []) {
  for (const entry of folder.item ?? []) {
    requests++;
    const request = entry.request;
    if (!request?.method || !request?.url) {
      problems.push(`bad request ${folder.name}/${entry.name}`);
    }
    for (const event of entry.event ?? []) {
      scripts++;
      try {
        new Function("pm", event.script.exec.join("\n"));
      } catch (error) {
        problems.push(`script syntax ${folder.name}/${entry.name}: ${error.message}`);
      }
    }
    const text = JSON.stringify(entry);
    for (const match of text.matchAll(/\{\{([^}]+)\}\}/g)) usedVariables.add(match[1]);
    if (request?.body?.mode === "raw") {
      const raw = request.body.raw
        .replace(/\{\{\$timestamp\}\}/g, "1700000000")
        .replace(/\{\{[^}]+\}\}/g, "1");
      try {
        JSON.parse(raw);
      } catch (error) {
        problems.push(`raw body ${folder.name}/${entry.name}: ${error.message}`);
      }
    }
  }
}
for (const variable of usedVariables) {
  if (!variable.startsWith("$") && !variables.has(variable)) {
    problems.push(`undefined postman variable ${variable}`);
  }
}

console.log(
  `openapi ${doc.openapi}: ${Object.keys(doc.paths ?? {}).length} paths, ` +
    `${operations.size} operations (${apiOperations.size} API ops; controllers expose ` +
    `${controllerOperations.size}), ${refs.size} refs resolved`,
);
console.log(
  `postman v2.1: ${(collection.item ?? []).length} folders, ${requests} requests, ` +
    `${scripts} scripts, ${usedVariables.size} template vars resolved`,
);
console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "all documentation checks passed");
process.exitCode = problems.length ? 1 : 0;
