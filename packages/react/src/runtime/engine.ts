import type { Repair } from "../normalizer";
import type { QuickJSWASMModule } from "quickjs-emscripten";
import type { Frame, Input, Program, State } from "../protocol";
import bootstrap from "#guest";
import { catalog } from "../protocol/catalog";
import { validateFrame, validateInput } from "./validate";
import { createSandbox, type Sandbox } from "./sandbox";
export class Engine {
  private vm?: Sandbox;
  private program?: Program;
  private components?: readonly string[];
  private frame?: Frame;
  private disposed = false;
  repairs: readonly Repair[] = [];
  readonly stats = { contexts: 0, installs: 0, events: 0 };
  constructor(private wasm: QuickJSWASMModule) {}
  private open() {
    if (this.vm) return;
    this.vm = createSandbox(this.wasm, "answer");
    this.stats.contexts++;
    const bindings = Object.fromEntries(
      [...catalog]
        .filter(([, entry]) => entry.binding)
        .map(([name, entry]) => [name, entry.binding]),
    );
    this.vm.evaluate(
      "const __bindings=" +
        JSON.stringify(bindings) +
        ";\n" +
        bootstrap +
        '\n;""',
    );
  }
  private install(program: Program, state?: State) {
    const init = JSON.stringify({
      state,
      constants: program.constants,
      appData: program.appData ?? {},
    });
    return this.vm!.evaluate(
      `__session.run(function(DIL,__dil,GenUI,MemoryCite){'use strict';\n${program.code}\n},JSON.parse(${JSON.stringify(init)}))`,
    );
  }
  run(input: Input): Frame {
    if (this.disposed) throw Error("Runtime has been disposed");
    if (input.type === "event") {
      if (!this.frame) throw Error("Program has not loaded");
      if (
        input.revision !== undefined &&
        input.revision !== this.frame.revision
      )
        throw Error("Control revision is stale");
      validateInput(this.frame, input);
    }
    try {
      const cold = !this.vm;
      this.open();
      if (cold && this.program && input.type === "event")
        this.install(this.program, this.frame?.state);
      const raw =
        input.type === "install"
          ? this.install(
              input.program,
              input.state ?? (cold ? this.frame?.state : undefined),
            )
          : this.vm!.evaluate(
              `__session.run(null,JSON.parse(${JSON.stringify(JSON.stringify(input))}))`,
            );
      if (raw.length > 700000) throw Error("Render output is too large");
      const repairs: Repair[] = [];
      const frame = validateFrame(
        JSON.parse(raw),
        input.type === "install" ? input.components : this.components,
        repairs,
      );
      this.repairs = repairs;
      frame.revision = (this.frame?.revision ?? 0) + 1;
      this.frame = frame;
      if (input.type === "install") {
        this.program = input.program;
        this.components = input.components;
        this.stats.installs++;
      } else this.stats.events++;
      return frame;
    } catch (error) {
      this.vm?.dispose();
      this.vm = undefined;
      throw error;
    }
  }
  close() {
    this.disposed = true;
    if (this.vm) {
      try {
        this.vm!.evaluate('__session.close();""');
      } finally {
        this.vm.dispose();
        this.vm = undefined;
      }
    }
  }
}
