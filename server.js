import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(__dirname, "site");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use(express.static(siteDir, { extensions: ["html"] }));

app.get("/", (_req, res) => {
  res.sendFile(path.join(siteDir, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Bajo México serving site/ on http://${HOST}:${PORT}`);
});
