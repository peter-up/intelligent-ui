import {
  newQuickJSWASMModule,
  newVariant,
  RELEASE_SYNC,
} from "quickjs-emscripten";
import wasmLocation from "@jitl/quickjs-wasmfile-release-sync/wasm?url";

export function loadWasm() {
  return newQuickJSWASMModule(newVariant(RELEASE_SYNC, { wasmLocation }));
}
