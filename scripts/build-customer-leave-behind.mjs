import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildCustomerLeaveBehindPdf } from "../src/lib/customer-leave-behind-generator.js";

const root = process.cwd();
const outputPath = path.join(root, "public", "office-documents", "customer-leave-behind.pdf");
const pdf = await buildCustomerLeaveBehindPdf({ variant: "color" });
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, pdf);
console.log(outputPath);
