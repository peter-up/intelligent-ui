# Writing interactive answers

Open the source editor and run the first example. Moving the servings slider from 3 to 8 changes the total from 36 to 96 dollars and reveals the shipping badge.

```mdx
## Estimate an order

{@body const [n,setN] = DIL.useState(3)}
<card title="Shopping list">
  <row justify="between"><text>Servings</text><bold>{n}</bold></row>
  <slider label="Servings" min={1} max={12} step={1} value={n} onChange={setN}/>
  <stat label="Total" value={n*12} unit=" USD"/>
  {#if n>=8}<badge color="success">Free shipping</badge>{/if}
</card>
```

## Text and controls

Write Markdown at the top level. Code fences display source literally. Inside components use `<text>`, `<bold>` and expressions in braces. Quote simple strings and use JSX braces for numbers, booleans, objects and callbacks.

Declare state before a component uses it so controls can run before the stream ends. Use stable state names. `onChange` receives the new value directly. `onClick` has no browser event argument.

## Lists and conditions

```mdx
{@body const tasks=["Check the build","Review the notes","Notify the team"]}
{@body const [done,setDone]=DIL.useState([])}
<card title="Prepare a release">
  {#each tasks as item}
    <checkbox key={item} checked={done.includes(item)}
      onChange={v=>setDone(v?[...done,item]:done.filter(t=>t!==item))}>
      {item}
    </checkbox>
  {/each}
  <progress value={done.length} max={tasks.length}/>
  {#if done.length===tasks.length}
    <badge color="success">All done</badge>
  {:else}
    <caption>Remaining tasks {tasks.length-done.length}</caption>
  {/if}
</card>
```

Use a unique key among siblings and stable data IDs for reorderable lists. Keep state JSON serializable and update it immutably. The runtime supports `useState`, `useReducer`, `useRef`, `useMemo`, `useCallback`, `useEffect` and `useLayoutEffect`. Keep hook order stable. Layout effects cannot read the host DOM.

## Images and HTML

```mdx
<image query="night sky" alt="night sky"/>
<html>
  <button id="counter">Clicks so far 0</button>
  <script>
    let n = 0;
    const button = document.getElementById("counter");
    button.addEventListener("click", () => {
      button.textContent = "Clicks so far " + (++n);
    });
  </script>
</html>
```

Images look in the local gallery first. The host asks for permission before searching online. HTML starts with a static preview. Select **Run script** to enable basic DOM operations and synchronous events. Timers, networking, external scripts and WebGL are unavailable. See [the complete demo](../apps/demo/src/examples/lab.dil).

## Troubleshooting

Check the recovery log, current state and compiled output in the inspector. A slider needs a positive step and a maximum above its minimum. Replay preserves state. Reset clears the current answer's state. See the [component reference](components.md).
