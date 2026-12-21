import bridge from "./guest/html.js?raw";
import dom from "linkedom/worker?raw";
import { createSandbox, type Sandbox } from "./sandbox";
import { loadWasm } from "./wasm";
// linkedom and all model scripts live inside a second VM. No browser or
// worker objects are injected. Only serialized markup leaves the VM.
const domSource = dom
  .slice(0, dom.lastIndexOf("\nexport {"))
  .replace(/decodeBase64\("([A-Za-z0-9+/=]+)"\)/g, (_, b64) => {
    const bytes = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0));
    return (
      "new Uint16Array([" +
      [...new Uint16Array(bytes.buffer, 0, bytes.length >> 1)].join(",") +
      "])"
    );
  });
const init = `(()=>{
 const Intl={NumberFormat:class {format(n){return String(+n.toFixed(6))}}}
 ${domSource}
 return parseHTML
})()`;
let vm: Sandbox;
self.onmessage = async ({ data }) => {
  try {
    if (data.source !== undefined) {
      vm = createSandbox(await loadWasm(), "html");
      const source = "<html><body>" + data.source + "</body></html>";
      vm.evaluate(`const window=(${init})(${JSON.stringify(source)}),document=window.document;
${bridge}
   ;''`);
      const scripts = JSON.parse(
        vm.evaluate("JSON.stringify(scripts)"),
      ) as string[];
      for (const script of scripts) vm.evaluate(script + '\n;""');
      vm.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'));''");
    } else vm.evaluate(`dispatch(${JSON.stringify(data)});""`);
    const markup = vm.evaluate("snapshot()");
    if (markup.length > 100000) throw Error("HTML content is too long");
    self.postMessage({ markup });
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 180) });
    self.close();
  }
};
