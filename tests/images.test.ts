import { test } from "node:test";
import assert from "node:assert/strict";
import { lookupImage } from "../apps/demo/src/server/images";
test("离线命中、受限外部图片来源和缓存", async () => {
  const signal = new AbortController().signal;
  assert.equal((await lookupImage("夜空", false, signal))?.src, "/sky.webp");
  let calls = 0;
  const request: typeof fetch = async (url) => {
    calls++;
    assert.equal(new URL(String(url)).hostname, "commons.wikimedia.org");
    return Response.json({
      query: {
        pages: {
          a: {
            index: 1,
            title: "unknown",
            imageinfo: [
              {
                mime: "image/jpeg",
                thumburl: "https://example.org/invalid.jpg",
              },
            ],
          },
          b: {
            index: 2,
            title: "moon",
            imageinfo: [
              {
                mime: "image/jpeg",
                thumburl:
                  "https://thumb.wikimedia.org/wikipedia/commons/ok.jpg",
              },
            ],
          },
        },
      },
    });
  };
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await lookupImage("Moon", true, signal, request))?.title,
      "moon",
    );
  assert.equal(calls, 1);
});
