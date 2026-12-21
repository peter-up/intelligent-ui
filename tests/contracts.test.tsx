import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import { compile } from "@intelligent-ui/react/compiler";
import {
  Display,
  DisplayParser,
  defineComponent,
  parseDisplay,
  parseDisplayWithDiagnostics,
  UIProvider,
} from "@intelligent-ui/react/display";
import {
  normalizeTree,
  catalog,
  standardNames,
  defineContract,
  publicComponents,
  resolveChildren,
  type VNode,
  type ChildContract,
} from "@intelligent-ui/react/protocol";
import { promptFor } from "@intelligent-ui/react/server";
import { engine, find } from "./helpers";

const same = [
  [
    '<Select name="s" options={["Mon","Fri"]}/>',
    '<Select name="s"><SelectItem label="Mon" value="Mon"/><SelectItem label="Fri" value="Fri"/></Select>',
  ],
  [
    '<Select name="s" options={[["Monday","m"],{"label":"Friday","value":"f"}]}/>',
    '<Select name="s"><SelectItem label="Monday" value="m"/><SelectItem label="Friday" value="f"/></Select>',
  ],
  ["<Button>Apply</Button>", '<Button label="Apply"/>'],
  [
    '<ListBlock items={["Tea",["Coffee","Hot"]]}/>',
    '<ListBlock><ListItem title="Tea"/><ListItem title="Coffee" subtitle="Hot"/></ListBlock>',
  ],
  [
    '<Steps items={[["Pay","Confirm amount"]]}/>',
    '<Steps><StepsItem title="Pay" details="Confirm amount"/></Steps>',
  ],
  [
    '<FollowUpBlock items={["More","Less"]}/>',
    '<FollowUpBlock><FollowUpItem text="More"/><FollowUpItem text="Less"/></FollowUpBlock>',
  ],
  [
    '<Buttons items={["Save",["Back","secondary"]]}/>',
    '<Buttons><Button label="Save"/><Button label="Back" variant="secondary"/></Buttons>',
  ],
  [
    '<Table columns={["Product",{"label":"Cost","type":"number"},{"label":"Action","type":"action"}]} rows={[["Tea",2,"Buy"],["Coffee",3,"View"]]}/>',
    '<Table><Col label="Product" data={["Tea","Coffee"]}/><Col label="Cost" type="number" data={[2,3]}/><Col label="Action" type="action" data={["Buy","View"]}/></Table>',
  ],
  [
    '<Form name="checkout" submit="Save"><Input name="user" label="Name" hint="Your full name"/><Select name="size" label="Size" options={["S"]}/></Form>',
    '<Form name="checkout"><FormControl label="Name" hint="Your full name"><Input name="user"/></FormControl><FormControl label="Size"><Select name="size"><SelectItem label="S" value="S"/></Select></FormControl><Buttons><Button label="Save"/></Buttons></Form>',
  ],
];
for (const chart of [
  "LineChart",
  "AreaChart",
  "BarChart",
  "HorizontalBarChart",
  "RadarChart",
]) {
  const composed =
    "<" +
    chart +
    ' labels={["A","B"]}><Series category="Units" values={[0,7]}/></' +
    chart +
    ">";
  for (const attrs of [
    'labels={["A","B"]} series={{"Units":[0,7]}}',
    'labels={["A","B"]} series={[{"category":"Units","values":[0,7]}]}',
    'labels={["A","B"]} values={[0,7]} category="Units"',
    'category="Units" data={[{"label":"A","value":0},{"label":"B","value":7}]}',
  ])
    same.push(["<" + chart + " " + attrs + "/>", composed]);
}
test("all built-in definitions declare a child policy and keep the public tag set", () => {
  assert.equal(standardNames.length, 70);
  assert.equal(publicComponents().length, 113);
  for (const entry of catalog.values()) assert.ok(entry.children.kind);
});
test("strict, streaming, interactive and repaired parsing agree on compact literals", () => {
  const vm = engine();
  for (const [short, expanded] of same) {
    const tree = parseDisplay(expanded);
    assert.deepEqual(parseDisplay(short), tree, short);
    assert.deepEqual(parseDisplayWithDiagnostics(short), {
      tree,
      diagnostics: [],
      repairs: [],
    });
    assert.equal(normalizeTree(tree).tree, tree);
    const parser = new DisplayParser();
    for (const c of short) {
      parser.write(c);
      parser.snapshot();
    }
    assert.deepEqual(parser.fork().finish(), tree);
    assert.deepEqual(parser.finish(), tree);
    assert.deepEqual(
      vm.run({ type: "install", program: compile(short) }).tree,
      vm.run({ type: "install", program: compile(expanded) }).tree,
    );
  }
});
test("inputs keep callbacks, selection values and host submit semantics", () => {
  const vm = engine();
  const source =
    '{@body const [s,setS]=DIL.useState("S")}\n<Form name="size" submit="Save"><Select name="pick" label="Pick" options={["S","L"]} value={s} onChange={setS}/></Form>';
  const frame = vm.run({ type: "install", program: compile(source) });
  const select = find(frame, "Select");
  assert.equal(select.children.length, 2);
  assert.equal(
    vm.run({ type: "event", target: select.events.onChange, value: "L" }).state
      .s,
    "L",
  );
});
test("generated nodes respect allowlists and cannot inject callbacks", () => {
  assert.throws(
    () => parseDisplay(same[0][0], false, { components: ["Select"] }),
    /not enabled/,
  );
  assert.throws(
    () =>
      parseDisplay(same[8][0], false, {
        components: standardNames.filter((n) => n !== "Button"),
      }),
    /not enabled/,
  );
  assert.throws(() =>
    parseDisplay(
      '<Select name="s" options={[{"value":"x","label":"x","onClick":"bad"}]}/>',
    ),
  );
  assert.throws(() =>
    parseDisplay(
      '<Form name="order" submit="Save"><Buttons><Button>Save</Button></Buttons></Form>',
    ),
  );
  assert.throws(() => parseDisplay('<Table columns={["a"]} rows={[[1,2]]}/>'));
  assert.throws(() =>
    parseDisplay(
      '<Table columns={["a"]} rows={[[1]]}><Col label="a" data={[2]}/></Table>',
    ),
  );
  assert.throws(() => parseDisplay('<Select name="s" options={["a","a"]}/>'));
  assert.throws(() =>
    parseDisplay('<LineChart labels={["Jan"]} series={{"Sales":[1,2]}}/>'),
  );
  assert.throws(() =>
    parseDisplay(
      '<LineChart labels={["Jan"]} values={[1]} category="A" series={{"B":[2]}}/>',
    ),
  );
  const res = parseDisplayWithDiagnostics(
    '<Card><Table columns={["a"]} rows={[[1,2]]}/><Button>Continue</Button></Card>',
  );
  assert.ok(res.diagnostics.length);
  assert.equal(
    ((res.tree[0] as VNode).children[1] as VNode).props.label,
    "Continue",
  );
});
test("custom slots drive prompt, validation, shorthands, normalization and view overrides", () => {
  const item = defineContract({
    name: "ChoiceValue",
    display: true,
    description: "An option",
    props: z.object({ caption: z.string() }),
    example: '<ChoiceValue caption="a"/>',
  });
  const owner = defineComponent({
    name: "ChoiceList",
    display: true,
    description: "A set of choices",
    props: z.object({}),
    children: {
      kind: "collection",
      slot: "choices",
      accept: [item.name],
      min: 1,
      max: 2,
      data: true,
    },
    shorthand: {
      kind: "items",
      prop: "values",
      item: item.name,
      fields: ["caption"],
      stringFields: ["caption"],
    },
    example: '<ChoiceList values={["X"]}/>',
    render: ({ slots, children }) => (
      <b>
        {slots?.choices.map((c) => String(c.props.caption)).join(",")}
        {children}
      </b>
    ),
  });
  try {
    const source = '<ChoiceList values={["A","B"]}/>';
    const t = promptFor({
      components: [item.name, owner.name],
      mode: "display",
    });
    assert.doesNotMatch(t, /choices=ChoiceValue/);
    assert.match(t, /values=/);
    assert.doesNotMatch(
      promptFor({ components: [owner.name], mode: "display" }),
      /ChoiceValue|values=\{/,
    );
    assert.throws(() => parseDisplay("<ChoiceList/>"));
    assert.throws(() =>
      parseDisplay("<ChoiceList><Badge text='x'/></ChoiceList>"),
    );
    assert.throws(() => parseDisplay('<ChoiceList values={["A","B","C"]}/>'));
    const tree = parseDisplay(source);
    assert.equal((tree[0] as VNode).children.length, 2);
    const raw: VNode = {
      type: "ChoiceList",
      props: { values: ["A", "B"] },
      events: {},
      children: [],
    };
    assert.deepEqual(normalizeTree([raw]).tree, tree);
    assert.deepEqual(raw.props, { values: ["A", "B"] });
    assert.match(
      renderToStaticMarkup(<Display source={source} />),
      /<b>A,B<\/b>/,
    );
    assert.match(
      renderToStaticMarkup(
        <UIProvider
          views={{
            ChoiceList: ({ slots }) => <em>{slots?.choices.length}</em>,
          }}
        >
          <Display source={source} />
        </UIProvider>,
      ),
      /<em>2<\/em>/,
    );
  } finally {
    owner.unregister();
    item.unregister();
  }
});
test("contract registration rejects overlapping children and collisions with canonical props", () => {
  const spec = {
    name: "LocalContainer",
    description: "Local",
    display: true,
    props: z.object({ items: z.array(z.string()) }),
    example: "<LocalContainer/>",
  };
  const rule: ChildContract = {
    kind: "slots",
    slots: { left: { accept: ["Card"] }, right: { accept: ["Card"] } },
  };
  assert.throws(() => defineContract({ ...spec, children: rule }));
  assert.throws(() =>
    defineContract({
      ...spec,
      shorthand: {
        kind: "items",
        prop: "items",
        fields: ["label"],
        item: "Button",
      },
    }),
  );
  assert.ok(!catalog.has(spec.name));
  assert.ok(resolveChildren({ kind: "single", accept: ["Input"] }, []).issue);
});

test("pending forms do not acquire a synthetic submit action until the form closes", () => {
  const parser = new DisplayParser().write(
    '<Form name="signup" submit="Go"><Input name="email" label="Email"/>',
  );
  assert.ok(!JSON.stringify(parser.snapshot()).includes('"type":"Button"'));
  assert.ok(
    !JSON.stringify(parser.fork().finish()).includes('"type":"Button"'),
  );
  assert.ok(
    JSON.stringify(parser.write("</Form>").finish()).includes(
      '"type":"Button"',
    ),
  );
});

test("slot rendering and explicit data allowlists work for custom views", () => {
  const definition = defineComponent({
    name: "DetailLayout",
    description: "Named areas",
    display: true,
    example:
      '<DetailLayout><Badge text="Open"/><Heading text="Tea"/></DetailLayout>',
    props: z.object({}),
    children: {
      kind: "slots",
      slots: {
        title: { accept: ["Heading"], min: 1, max: 1 },
        status: { accept: ["Badge"], max: 1 },
      },
    },
    render: ({ renderSlot }) => (
      <header>
        {renderSlot?.("title")}
        {renderSlot?.("status")}
      </header>
    ),
  });
  try {
    assert.match(
      renderToStaticMarkup(<Display source={definition.example} />),
      /Tea.*Open/,
    );
    assert.throws(() =>
      parseDisplay('<DetailLayout><Badge text="Open"/></DetailLayout>'),
    );
    assert.throws(() =>
      parseDisplay(
        '<DetailLayout><Heading text="Tea"/><Heading text="More"/></DetailLayout>',
      ),
    );
  } finally {
    definition.unregister();
  }
});
