import type { QuickJSWASMModule } from "quickjs-emscripten";

const limits = {
  answer: { memoryMiB: 24, timeout: 800, warmup: 3, maxChecks: 500 },
  html: { memoryMiB: 32, timeout: 900, warmup: 0, maxChecks: 800 },
};

// Each call creates a separate VM. Only strings cross the VM boundary.
export function createSandbox(
  wasm: QuickJSWASMModule,
  kind: keyof typeof limits,
) {
  const budget = limits[kind];
  const vm = wasm.newContext();
  vm.runtime.setMemoryLimit(budget.memoryMiB * 1024 * 1024);
  vm.runtime.setMaxStackSize(768 * 1024);
  let deadline = 0,
    checks = 0;
  vm.runtime.setInterruptHandler(
    () =>
      ++checks > budget.maxChecks ||
      (checks > budget.warmup && Date.now() > deadline),
  );
  return {
    evaluate(source: string): string {
      checks = 0;
      deadline = Date.now() + budget.timeout;
      const result = vm.evalCode(source);
      if (result.error) {
        const failure = result.error;
        try {
          const detail = vm.dump(failure);
          throw Error(String(detail?.message ?? detail).slice(0, 250));
        } finally {
          failure.dispose();
        }
      }
      try {
        return vm.getString(result.value);
      } finally {
        result.value.dispose();
      }
    },
    dispose() {
      vm.dispose();
    },
  };
}
export type Sandbox = ReturnType<typeof createSandbox>;
