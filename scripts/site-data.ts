import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { createHash } from "node:crypto";

import pkg from "../packages/react/package.json";
const root = "apps/web/generated/";
rmSync(root, { recursive: true, force: true });
mkdirSync(root, { recursive: true });
const checksum: string[] = [];
const save = (name: string, data: string | Buffer) => {
  writeFileSync(root + name, data);
  checksum.push(createHash("sha256").update(data).digest("hex") + "  " + name);
};
const downloads = ["intelligent-ui-react-" + pkg.version + ".tgz"];
for (const file of downloads) save(file, readFileSync("output/" + file));
copyFileSync("apps/web/src/mark.svg", root + "mark.svg");
for (const name of ["ridge.webp", "sky.webp"])
  copyFileSync("public/" + name, root + name);
for (const name of ["inter", "jetbrains-mono"])
  copyFileSync(
    "node_modules/@fontsource-variable/" + name + "/LICENSE",
    root + name + "-license.txt",
  );
copyFileSync(
  "third_party/generative-ui-bench/LICENSE-DATA.md",
  root + "LICENSE-DATA.md",
);
copyFileSync("LICENSE", root + "LICENSE.txt");
writeFileSync(root + "SHA256SUMS.txt", checksum.join("\n") + "\n");
