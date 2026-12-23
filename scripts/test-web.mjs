import { chromium } from "playwright-core";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const server = express()
  .use("/intelligent-ui", express.static("apps/web/dist"))
  .listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/intelligent-ui/";
const browser = await chromium.launch();
mkdirSync("output/site", { recursive: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 160));
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await page.route("**/*", (r) => {
  if (r.request().url().startsWith(url)) return r.continue();
  errors.push(r.request().url().slice(0, 110));
  return r.abort();
});
page.setDefaultTimeout(6000);
const btn = (name) => page.getByRole("button", { name, exact: true });
const text = (s) => page.getByText(s, { exact: true }).first().waitFor();
const fits = () =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const shot = (name) =>
  page.screenshot({ path: "output/site/" + name + ".png" });
try {
  for (const line of readFileSync("apps/web/dist/SHA256SUMS.txt", "utf8")
    .trim()
    .split("\n")) {
    const [hash, name] = line.split("  ");
    assert.equal(
      createHash("sha256")
        .update(readFileSync("apps/web/dist/" + name))
        .digest("hex"),
      hash,
    );
  }
  for (const path of ["intelligent-ui-react-0.1.0.tgz"]) {
    const r = await fetch(url + path);
    assert.equal(r.status, 200);
    assert.deepEqual(
      Buffer.from(await r.arrayBuffer()),
      readFileSync("apps/web/dist/" + path),
    );
  }
  await page.goto(url);
  await page.getByLabel("Response source").waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page
      .getByRole("link", { name: "Playground", exact: true })
      .getAttribute("aria-current"),
    "page",
  );
  await btn("1W").click();
  await text("4.2%");
  await btn("1M").click();
  await shot("playground");
  const editor = page.getByLabel("Response source");
  const options = page.locator(".workTools select");
  await editor.waitFor();
  await editor.fill('<Shipment city="Oxford" status="Arriving"/>');
  await text("Delivery to Oxford");
  await btn("Custom").click();
  await text("Oxford");
  await btn("Default").click();
  await btn("Reset").click();
  const original = await editor.inputValue();
  const speed = page.getByLabel("Replay speed");
  const progress = page.getByRole("progressbar", { name: "Replay progress" });
  assert.equal(await speed.inputValue(), "1");
  await btn("Replay stream").click();
  await btn("Stop").waitFor();
  await progress.waitFor();
  await btn("1W").waitFor();
  const partial = await editor.inputValue();
  assert.ok(original.startsWith(partial) && partial.length < original.length);
  assert.equal(await btn("View statement").count(), 0);
  await shot("streaming");
  await speed.selectOption("2");
  assert.ok((await editor.inputValue()).length >= partial.length);
  await btn("Replay stream").waitFor({ timeout: 10000 });
  assert.equal(await editor.inputValue(), original);
  assert.equal(await progress.count(), 0);
  await btn("View statement").click();
  await page.getByText(/click · Button/).waitFor();

  await options.selectOption("shipment");
  const short = await editor.inputValue();
  await speed.selectOption("0.5");
  await btn("Replay stream").click();
  await page.waitForFunction(
    () => document.querySelector(".editor textarea").value.length >= 5,
  );
  await btn("Stop").click();
  assert.equal(await editor.inputValue(), short);
  assert.ok(await editor.isEditable());
  await speed.selectOption("2");
  await options.selectOption("mixed");
  const stage = page.locator(".stage");
  await stage.getByRole("heading", { name: "Weekly sales" }).waitFor();
  assert.equal(await stage.locator("strong").first().textContent(), "157 cups");
  await stage.locator(".iui-chart svg.recharts-surface").first().waitFor();
  await stage.locator("ul li em").waitFor();
  assert.equal(await stage.locator("ul li").count(), 2);
  await shot("markdown-ui");
  await editor.fill(
    [
      "## Heading",
      "",
      '**Sales** & _notes_ with [a link](https://example.org) and `<Badge text="inline"/>`.',
      "",
      '<Card><Heading text="Visible UI"/></Card>',
      "",
      "- One",
      "- Two",
      "",
      "> More information",
      "",
      "```jsx",
      '<Button label="Code only"/>',
      "```",
    ].join("\n"),
  );
  await stage.getByText("Visible UI", { exact: true }).waitFor();
  await btn("Replay stream").click();
  await btn("Stop").waitFor();
  await btn("Replay stream").waitFor();
  await stage.locator("pre code").waitFor();
  assert.equal(await stage.locator("h2").first().textContent(), "Heading");
  assert.equal(await stage.locator("p strong").first().textContent(), "Sales");
  assert.equal(await stage.locator("p em").first().textContent(), "notes");
  assert.equal(
    await stage.locator("a").first().getAttribute("href"),
    "https://example.org",
  );
  assert.equal(
    await stage.locator("p code").first().textContent(),
    '<Badge text="inline"/>',
  );
  assert.equal(
    await stage
      .locator("pre code")
      .first()
      .innerText()
      .then((s) => s.trim()),
    '<Button label="Code only"/>',
  );
  assert.equal(await stage.locator("button").count(), 0);
  assert.equal(await stage.locator("ul li").count(), 2);
  assert.equal(
    await stage.locator("blockquote").innerText(),
    "More information",
  );
  assert.equal(await stage.locator("[role=alert]").count(), 0);
  await editor.fill("<p>Raw HTML</p>");
  await stage.locator("[role=alert]").first().waitFor();
  assert.equal(await stage.locator("p").count(), 0);
  for (const name of ["shorthand", "composed"]) {
    await options.selectOption(name);
    await page
      .locator(".stage .iui-chart svg.recharts-surface")
      .first()
      .waitFor();
    await page.locator(".stage td").filter({ hasText: "Oolong" }).waitFor();
    const form = page.locator(".stage form");
    await form.locator("[name=email]").fill("sam@example.org");
    await form.locator("select").selectOption("Weekly");
    await btn("Send report").click();
    await page
      .getByText(/submit · Form · report .*sam@example.org.*Weekly/)
      .waitFor();
    assert.equal(await page.locator(".stage [role=alert]").count(), 0);
    await shot("sales-" + name);
  }
  await options.selectOption("recovery");
  await text("Repair log · 2");
  await page.getByLabel("Strict validation").check();
  await page.locator(".stage [role=alert]").waitFor();
  await page.getByLabel("Strict validation").uncheck();
  await text("Repair log · 2");
  const tags = await options
    .locator("optgroup")
    .last()
    .locator("option")
    .allTextContents();
  assert.equal(tags.length, 70);
  for (const tag of tags) {
    await options.selectOption(tag);
    await page.waitForFunction(
      () => !document.querySelector(".stage .iui-loading"),
    );
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    assert.equal(
      await page.locator(".stage [role=alert], .stage .iui-issue").count(),
      0,
      tag,
    );
    assert.ok(
      await page
        .locator(".stage .document")
        .evaluate((el) => el.children.length > 0),
      tag,
    );
    if (["Image", "ImageBlock", "ImageGallery"].includes(tag))
      await page.locator(".stage img").first().waitFor();
  }
  const catalog = page.getByLabel("Display catalog");
  const originalDraft = await editor.inputValue();
  for (const [profile, n] of [
    ["basic", 8],
    ["enhanced", 16],
  ]) {
    await catalog.selectOption(profile);
    const list = await options
      .locator("optgroup")
      .last()
      .locator("option")
      .allTextContents();
    assert.equal(list.length, n);
    if (profile === "basic") {
      await btn("Approve").click();
      await page.getByText(/click · Button · Approve/).waitFor();
      await btn("What's left?").click();
      await shot("basic");
      await editor.fill('<BarChart labels={["A"]} values={[2]}/>');
      await stage.locator('[role="alert"]').first().waitFor();
      await btn("Reset").click();
      await btn("Approve").waitFor();
    } else {
      await stage.locator(".iui-chart svg.recharts-surface").first().waitFor();
      const choice = stage.getByRole("radio").first();
      await choice.click();
      assert.equal(await choice.getAttribute("aria-checked"), "true");
      await shot("enhanced");
    }
    for (const tag of list) {
      await options.selectOption(tag);
      await page.waitForFunction(
        () => !document.querySelector(".stage .iui-loading"),
      );
      assert.equal(
        await stage.locator('[role="alert"],.iui-issue').count(),
        0,
        profile + " " + tag,
      );
    }
  }
  await btn("Interactive").click();
  assert.equal(
    await options.locator("optgroup").last().locator("option").count(),
    70,
  );
  await btn("Display").click();
  assert.equal(await catalog.inputValue(), "enhanced");
  await catalog.selectOption("standard");
  assert.equal(await editor.inputValue(), originalDraft);
  assert.equal(
    await options.locator("optgroup").last().locator("option").count(),
    70,
  );
  await options.selectOption("counter");
  assert.equal(await catalog.count(), 0);
  assert.equal(await speed.count(), 0);
  await btn("Add one").click();
  await text("2");
  await editor.fill(
    "{@body const [n,setN]=DIL.useState(3)}<button onClick={()=>setN(n+2)}>Stock {n}</button>",
  );
  await btn("Run").click();
  await btn("Stock 3").click();
  await btn("Stock 5").waitFor();
  await options.selectOption("coffee");
  await page.getByRole("slider").press("ArrowRight");
  await text("81");
  const goChat = () =>
    page.getByRole("link", { name: "Chat demo", exact: true }).click();
  await goChat();
  const chat = page.locator(".chatPage");
  const submit = async (q) => {
    await chat.getByLabel("Message", { exact: true }).fill(q);
    await btn("Send message").click();
  };
  await btn("Open in Playground").waitFor();
  await shot("chat");
  await chat.getByRole("slider").press("ArrowRight");
  await chat.getByText("$123", { exact: true }).waitFor();
  await submit("What is my break-even point?");
  await chat.getByText("At 81 cups, your daily profit is $123.").waitFor();
  await btn("Track an order").click();
  await chat.getByRole("button", { name: "Track order", exact: true }).click();
  await chat.getByText("Brooklyn sorting center").waitFor();
  await btn("New chat").click();
  await text("Try a sample conversation");
  await submit("How about 120 cups?");
  await chat.getByText("$240", { exact: true }).waitFor();
  await btn("Open in Playground").click();
  await editor.waitFor();
  assert.match(await editor.inputValue(), /useState\(120\)/);
  await page.locator(".stage").getByText("$240", { exact: true }).waitFor();
  await goChat();
  await btn("Replay").click();
  await chat.getByText("Streaming…").waitFor();
  await btn("Replay").waitFor();
  await btn("Portfolio chart").click();
  await chat.getByRole("button", { name: "View statement" }).click();
  await chat.getByText("Closing balance", { exact: true }).waitFor();
  await btn("New chat").click();
  await btn("Coffee calculator").click();
  await btn("Open in Playground").waitFor();
  for (const width of [320, 390, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const section of ["", "chat", "playground"]) {
      await page.goto(url + "#/" + section);
      if (section === "playground" || !section) await editor.waitFor();
      if (section === "chat")
        await chat.getByLabel("Message", { exact: true }).waitFor();

      await page.waitForTimeout(150);
      assert.ok(await fits(), width + " " + section);
      if (width === 390 && section) await shot("mobile-" + section);
    }
  }
  for (const profile of ["basic", "enhanced"]) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(url + "#/playground/" + profile);
    await page.waitForFunction(
      (name) =>
        document.querySelector('[aria-label="Display catalog"]')?.value ===
        name,
      profile,
    );
    assert.ok(await fits());
    assert.ok(
      await page
        .locator(".editor .bar")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS static subpath · assets · Playground · chat state and follow-ups · 8/16/70 catalogs · custom adapter · worker · 5 viewports",
  );
} catch (e) {
  console.error(
    errors.slice(0, 5),
    (await page.locator("body").innerText()).slice(0, 600),
  );
  await shot("failed");
  throw e;
} finally {
  await browser.close();
  server.close();
  server.closeAllConnections();
}
