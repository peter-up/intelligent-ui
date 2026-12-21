// This bootstrap is evaluated only inside QuickJS. Callback closures stay in the guest.
// QuickJS has no Intl. Supply the en-US grouping used in the public billing fixture.
Number.prototype.toLocaleString = function (locale, opts = {}) {
  const n = Number(this);
  if (locale !== "en-US" || !isFinite(n)) return String(n);
  const places = Math.min(20, opts.maximumFractionDigits ?? 3);
  const [whole, part = ""] = Math.abs(n).toFixed(places).split(".");
  const dec = part
    .replace(/0+$/, "")
    .padEnd(Math.min(20, opts.minimumFractionDigits ?? 0), "0");
  return (
    (n < 0 ? "-" : "") +
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (dec ? "." + dec : "")
  );
};
globalThis.__session = (() => {
  const state = Object.create(null),
    slots = new Map();
  let handlers = new Map(),
    program,
    constants,
    appData,
    tree,
    copy;
  let scope = "",
    cursor = 0,
    seen = new Set(),
    effects = [],
    dirty = false,
    interacting = false;
  const get = (k, d) => (Object.hasOwn(state, k) ? state[k] : d);
  const set = (k, v) => {
    const next = typeof v === "function" ? v(state[k]) : v;
    if (!Object.is(next, state[k])) dirty = true;
    state[k] = next;
  };
  const same = (a, b) =>
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((v, i) => Object.is(v, b[i]));
  function slot(type, key) {
    const index = cursor++;
    const id = scope + (key === undefined ? "#" + index : ":" + key);
    if (seen.has(id)) throw Error("Duplicate hook " + id);
    seen.add(id);
    if (!slots.has(id)) slots.set(id, { type });
    const s = slots.get(id);
    if (s.type !== type) throw Error("Hook order changed for " + id);
    return [s, id];
  }
  function hook(v, k) {
    const [h, id] = slot("state", k);
    const name = scope || k === undefined ? id : String(k);
    h.name = name;
    if (!Object.hasOwn(state, name)) set(name, v);
    h.set ??= (x) => set(name, x);
    return [state[name], h.set];
  }
  function memo(fn, deps) {
    const [h] = slot("memo");
    if (!same(h.deps, deps)) {
      h.value = fn();
      h.deps = deps;
    }
    return h.value;
  }
  function effect(fn, deps, phase) {
    const [h] = slot(phase);
    if (!same(h.deps, deps)) effects.push({ fn, deps, h, phase });
  }
  const DIL = {
    state,
    get,
    set,
    named: (k, v, o) =>
      typeof v === "string" &&
      o !== undefined &&
      !(o && typeof o === "object" && "key" in o)
        ? hook(o, v)
        : hook(v, o?.key ?? k),
    useState: (v, o) => hook(v, o?.key),
    useReducer: (reduce, initial, init) => {
      const [v, put] = hook(() => (init ? init(initial) : initial));
      const [h] = slot("reducer");
      h.reduce = reduce;
      h.dispatch ??= (action) => put((prev) => h.reduce(prev, action));
      return [v, h.dispatch];
    },
    useMemo: memo,
    useCallback: (f, deps) => memo(() => f, deps),
    useRef: (v) => {
      const [h] = slot("ref");
      return (h.ref ??= { current: v });
    },
    useEffect: (fn, deps) => effect(fn, deps, 1),
    useLayoutEffect: (fn, deps) => effect(fn, deps, 0),
    useConstants: () => constants,
    useAppData: (f) => f(appData),
    render: (node) => {
      tree = encode([node], "");
    },
  };
  const GenUI = {
    copy: (value) => {
      if (interacting) copy = String(value).slice(0, 4096);
    },
  };
  const MemoryCite = () => null;
  const __dil = {
    Fragment: Symbol(),
    jsx(type, props, ...children) {
      if (type === __dil.Fragment) return children;
      return { type, props: props || {}, children };
    },
  };
  function encode(nodes, path) {
    const siblings = new Set();
    return nodes
      .flat(Infinity)
      .filter((x) => x != null && typeof x !== "boolean")
      .flatMap((x, i) => {
        if (typeof x !== "object") return String(x);
        const { type, props, children } = x;
        if (!children || !props) return [];
        const key =
          path +
          "/" +
          (typeof type === "function" ? type.name : type) +
          ":" +
          (props.key == null ? "#" + i : "$" + encodeURIComponent(props.key));
        if (siblings.has(key)) throw Error("Duplicate component key");
        siblings.add(key);
        if (typeof type === "function") {
          const old = scope,
            pos = cursor;
          scope =
            path === "" && String(props.key).startsWith("body:") ? "" : key;
          cursor = 0;
          const result = encode([type({ ...props, children })], key);
          if (
            props.key != null &&
            result.length === 1 &&
            typeof result[0] === "object"
          )
            result[0].props.key = props.key;
          scope = old;
          cursor = pos;
          return result;
        }
        if (typeof type !== "string") return [];
        const events = {},
          data = Object.create(null);
        if (props.bind && Object.hasOwn(__bindings, type)) {
          const k = props.bind;
          const { prop, event, initial } = __bindings[type];
          if (!Object.hasOwn(state, k)) state[k] = props[prop] ?? initial;
          props[prop] = state[k];
          props[event] = (v) => set(k, v);
        }
        for (const [k, v] of Object.entries(props)) {
          if (typeof v === "function") {
            if (/^on[A-Z]\w*$/.test(k)) {
              events[k] = key + ":" + k;
              handlers.set(events[k], v);
            }
          } else data[k] = v;
        }
        return { type, props: data, children: encode(children, key), events };
      });
  }
  function run(next, input) {
    copy = undefined;
    if (next) {
      if (input.state) Object.assign(state, input.state);
      program = next;
      constants = input.constants;
      appData = input.appData;
    } else {
      const fn = handlers.get(input.target);
      if (!fn) throw Error("Control has changed");
      interacting = true;
      try {
        fn(input.value);
      } finally {
        interacting = false;
      }
    }
    for (let pass = 0; pass < 20; pass++) {
      seen = new Set();
      effects = [];
      cursor = 0;
      scope = "";
      tree = [];
      handlers = new Map();
      program(DIL, __dil, GenUI, MemoryCite);
      dirty = false;
      for (const [id, h] of slots)
        if (!seen.has(id)) {
          if (typeof h.cleanup === "function") h.cleanup();
          if (h.name !== undefined) delete state[h.name];
          slots.delete(id);
        }
      effects.sort((a, b) => a.phase - b.phase);
      for (const { h } of effects)
        if (typeof h.cleanup === "function") h.cleanup();
      for (const { h, fn, deps } of effects) {
        h.deps = deps;
        h.cleanup = fn();
      }
      if (!dirty) return JSON.stringify({ tree, state, copy });
    }
    throw Error("Effect update limit exceeded");
  }
  return {
    run,
    close() {
      for (const h of slots.values())
        if (typeof h.cleanup === "function") h.cleanup();
      slots.clear();
      handlers.clear();
    },
  };
})();
