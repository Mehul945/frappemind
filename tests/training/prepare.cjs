const fs = require("node:fs");
fs.writeFileSync(
  "runtime.js",
  fs.readFileSync("../../dist/model.js", "utf8") + "\nminiMindWorker();\n",
);
fs.writeFileSync(
  "base.bin",
  Buffer.concat(
    Array.from({ length: 8 }, (_, n) =>
      fs.readFileSync("../../dist/mm-r2-" + n + ".bin"),
    ),
  ),
);
require("./build.js");
