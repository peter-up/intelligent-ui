import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { releaseFiles } from "../scripts/release-files";

const root = process.cwd();
const files = releaseFiles(root);
if (existsSync(".git")) {
  const tracked = execFileSync("git", ["ls-files", "-z"], {
    encoding: "utf8",
  }).split("\0");
  for (const file of tracked)
    if (file && !files.has(file))
      throw Error("Tracked path outside the source distribution: " + file);
}
console.log("Source preflight passed for " + files.size + " files");
if (!process.argv.includes("--check")) {
  const directory = mkdtempSync(join(tmpdir(), "intelligent-ui-pack-"));
  try {
    const { version, name } = JSON.parse(files.get("package.json")!.toString());
    if (
      !/^[a-z0-9-]+$/.test(name) ||
      !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)
    )
      throw Error("Invalid archive name");
    const prefix = `${name}-${version}`;
    const output = resolve("output", prefix + ".zip");
    mkdirSync(dirname(output), { recursive: true });
    // Create a temporary index containing only the reviewed bytes. Never use
    // the developer's working index or include its config, remotes or history.
    for (const [file, bytes] of files) {
      const path = join(directory, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    }
    const git = (...args: string[]) =>
      execFileSync("git", args, {
        cwd: directory,
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          HOME: directory,
          SystemRoot: process.env.SystemRoot,
          GIT_CONFIG_NOSYSTEM: "1",
          GIT_CONFIG_GLOBAL: join(directory, "no-global-config"),
        },
      }).trim();
    git("init", "-q");
    git("add", "-f", "--", ".");
    const tree = git("write-tree");
    git(
      "archive",
      "--format=zip",
      "--prefix=" + prefix + "/",
      "--output=" + output,
      tree,
    );
    const sum = createHash("sha256").update(readFileSync(output)).digest("hex");
    writeFileSync(output + ".sha256", sum + "  " + basename(output) + "\n");
    console.log("Wrote " + output + "\nSHA-256 " + sum);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
