import { writeFile } from "node:fs/promises";
import { createOpenApiDocument } from "../app.js";

const doc = await createOpenApiDocument();
await writeFile("openapi.json", `${JSON.stringify(doc, null, 2)}\n`, "utf8");
console.log("Exported openapi.json");
