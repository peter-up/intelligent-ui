import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  cpSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import assert from "node:assert/strict";
const pkg = JSON.parse(readFileSync("packages/react/package.json", "utf8"));
const file = resolve("output/intelligent-ui-react-" + pkg.version + ".tgz");
const temp = mkdtempSync(join(tmpdir(), "intelligent-ui-consumer-"));
const run = (program, args) =>
  execFileSync(program, args, {
    cwd: temp,
    stdio: "inherit",
    env: { ...process.env, OPENAI_API_KEY: "" },
  });
const write = (f, text) => writeFileSync(join(temp, f), text);
const versions = JSON.parse(readFileSync("package-lock.json")).packages;
const deps = [
  "react",
  "react-dom",
  "zod",
  "vite",
  "@types/react",
  "@types/react-dom",
  "@types/node",
  "typescript",
];
write(
  "package.json",
  JSON.stringify({
    private: true,
    type: "module",
    dependencies: {
      "@intelligent-ui/react": "file:./sdk.tgz",
      ...Object.fromEntries(
        deps.map((x) => [x, versions["node_modules/" + x].version]),
      ),
    },
  }),
);
cpSync(file, join(temp, "sdk.tgz"));
write(
  "index.html",
  '<html><body><main></main><script type="module" src="/app.tsx"></script></body></html>',
);
write(
  "tsconfig.json",
  JSON.stringify({
    compilerOptions: {
      module: "NodeNext",
      target: "ES2022",
      jsx: "react-jsx",
      noEmit: true,
      strict: true,
      types: ["vite/client", "node"],
      skipLibCheck: false,
    },
  }),
);
write(
  "server.mjs",
  `import {createUIResponse,promptFor,displayPresets} from "@intelligent-ui/react/server"
import {writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {defineComponent,standardNames,catalog} from "@intelligent-ui/react/protocol"
import {parseDisplay} from "@intelligent-ui/react/runtime"
assert.equal(displayPresets.basic.components.length,8)
assert.equal(displayPresets.enhanced.components.length,16)
assert.equal(promptFor(displayPresets.standard),promptFor({mode:"display"}))
assert.doesNotMatch(promptFor(displayPresets.basic),/BarChart|Table|FormControl/)
assert.match(promptFor(displayPresets.enhanced),/BarChart/)
assert.equal(catalog.get("Table").children.kind,"collection")
assert.match(promptFor({mode:"display"}),/Default to Markdown/)
assert.equal(promptFor({mode:"display"}),promptFor({mode:"display",components:standardNames}))
assert.match(promptFor({mode:"display",displayTemplate:"preferred"}),/Form →/)
assert.deepEqual(parseDisplay('<Table columns={["Name"]} rows={[["Tea"]]}/>'),parseDisplay('<Table><Col label="Name" data={["Tea"]}/></Table>'))
import {z} from "zod"
defineComponent({name:"Plan",props:z.object({name:z.string()}),description:"A named plan",display:true,example:'<Plan name="Pro"/>'})
assert.match(promptFor({mode:"display",components:["Plan"]}),/Plan/)
for(const mode of ["display","interactive"])for(const verbosity of ["minimal","compact","detailed"])for(const components of [undefined,standardNames]){
 const system=promptFor({mode,verbosity,components})
 assert.doesNotMatch(system,/[\\p{Script=Han}]/u)
 if(components)for(const name of components)assert.ok(system.includes(name))
}
writeFileSync('answer.txt',await createUIResponse(['{@body const [x,setX]=DIL.useState(2)}<button onClick={()=>setX(x+1)}>Units {x}</button>']).text())`,
);
// Test the two READMEs verbatim against the installed package, outside the workspace.
for (const [locale, path] of [
  ["en", "README.md"],
  ["zh", "README.zh-CN.md"],
]) {
  const md = readFileSync(path, "utf8");
  const examples = Array.from(
    md.matchAll(/```tsx\n([\s\S]*?)\n```/g),
    (match) => match[1],
  );
  assert.equal(examples.length, 2, path);
  const source = md.match(/```mdx\n([\s\S]*?)\n```/)?.[1];
  assert.ok(source, path);
  write(locale + "-message.tsx", examples[0]);
  write(locale + "-tracking.tsx", examples[1]);
  write(
    locale + ".tsx",
    `import {Message} from "./${locale}-message.js"
import {Tracking} from "./${locale}-tracking.js"
export default function Demo(){return <><Message text={${JSON.stringify(source)}}/><Tracking/></>}`,
  );
}
write(
  "app.tsx",
  `import type * as Server from "@intelligent-ui/react/server"
import type * as Protocol from "@intelligent-ui/react/protocol"
import type * as Headless from "@intelligent-ui/react/headless-react"
import type * as Components from "@intelligent-ui/react/components"
import type * as Compiler from "@intelligent-ui/react/compiler"
import type * as Normalizer from "@intelligent-ui/react/normalizer"
import type * as Runtime from "@intelligent-ui/react/runtime"
import type * as Adapter from "@intelligent-ui/react/shadcn"
import {createRoot} from "react-dom/client"
import {Display,defineComponent} from "@intelligent-ui/react/display"
import {Renderer,useUIStream} from "@intelligent-ui/react"
import "@intelligent-ui/react/styles.css"
import {z} from "zod"
defineComponent({name:"Plan",props:z.object({name:z.string()}),description:"A named plan",display:true,example:'<Plan name="Pro"/>',render:({props})=><strong>{props.name}</strong>})
function App(){
 const {frame,send,error}=useUIStream("a",{connect:signal=>fetch("./answer.txt",{signal})})
 return <><Display source={'<Card><Plan name="Team"/><Badge text="Live"/></Card>'}/>{error}{frame&&<Renderer tree={frame.tree} send={send}/>}</>
}
const root=createRoot(document.querySelector("main")!)
if(location.search==="?en") import("./en.js").then(({default:Demo})=>root.render(<Demo/>))
else if(location.search==="?zh") import("./zh.js").then(({default:Demo})=>root.render(<Demo/>))
else root.render(<App/>)`,
);
try {
  run("npm", [
    "install",
    "--prefer-offline",
    "--no-audit",
    "--no-fund",
    "--ignore-scripts",
    "--fetch-retries=1",
  ]);
  run(process.execPath, ["server.mjs"]);
  run(join(temp, "node_modules/.bin/tsc"), []);
  mkdirSync(join(temp, "public"));
  cpSync(join(temp, "answer.txt"), join(temp, "public/answer.txt"));
  run(join(temp, "node_modules/.bin/vite"), ["build", "--logLevel", "error"]);
  const browser = await chromium.launch();
  try {
    for (const prod of [true, false]) {
      const opts = {
        configFile: false,
        root: temp,
        logLevel: "error",
        server: { host: "127.0.0.1", port: 0 },
        preview: { host: "127.0.0.1", port: 0 },
      };
      const server = prod ? await preview(opts) : await createServer(opts);
      if (!prod) await server.listen();
      const page = await browser.newPage();
      page.on("pageerror", (e) => console.error(e.message.slice(0, 300)));
      page.on("console", (m) => {
        if (m.type() === "error") console.error(m.text().slice(0, 300));
      });
      page.on("worker", (w) => console.log("Worker", w.url().slice(0, 120)));
      try {
        page.setDefaultTimeout(13000);
        await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
        await page.getByText("Team", { exact: true }).first().waitFor();
        await page.getByText("Live", { exact: true }).first().waitFor();
        await page.getByRole("button", { name: "Units 2" }).click();
        await page.getByRole("button", { name: "Units 3" }).waitFor();
        assert.ok(
          await page
            .locator(".iui-card")
            .evaluate((n) => parseFloat(getComputedStyle(n).borderRadius) > 0),
        );
        for (const [locale, expected] of [
          ["en", ["128 orders shipped", "Brooklyn · In transit"]],
          ["zh", ["已发货 128 单", "上海 · 运输中"]],
        ]) {
          await page.goto(
            "http://127.0.0.1:" +
              server.httpServer.address().port +
              "/?" +
              locale,
          );
          for (const value of expected)
            await page.getByText(value, { exact: true }).waitFor();
        }
        console.log(
          "PASS",
          prod ? "production" : "dev",
          "consumer, styles, JSX, QuickJS interaction, both README examples",
        );
      } catch (e) {
        console.error((await page.locator("body").innerText()).slice(0, 400));
        throw e;
      } finally {
        await page.close();
        await server.close();
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
