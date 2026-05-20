const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(root, "data");
const dest = path.join(root, "client", "public", "data");

fs.mkdirSync(dest, { recursive: true });
for (const file of ["games.json", "roster.json"]) {
  fs.copyFileSync(path.join(src, file), path.join(dest, file));
}
console.log("Synced data/*.json -> client/public/data/");
