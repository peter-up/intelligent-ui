import { z } from "zod";
export const imageQuery = z.object({
  query: z.string().trim().min(1).max(120),
  online: z.boolean().default(false),
});
import type { Asset } from "@intelligent-ui/react/protocol";
const library = [
  {
    src: "/sky.webp",
    title: "夜空",
    keywords: "夜空 星空 星星 星轨 夜景 sky stars night",
  },
  {
    src: "/ridge.webp",
    title: "山脊与松林",
    keywords: "山峰 山脉 山脊 松林 风景 mountain forest ridge",
  },
];
const cache = new Map<string, { until: number; image: Asset }>();
export async function lookupImage(
  query: string,
  online: boolean,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<Asset | undefined> {
  if (!online) {
    const local = library.find((i) =>
      i.keywords.split(" ").some((word) => query.toLowerCase().includes(word)),
    );
    if (local) return { src: local.src, title: local.title };
    return;
  }
  const hit = cache.get(query);
  if (hit && hit.until > Date.now()) return hit.image;
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: query + " filetype:bitmap",
    gsrnamespace: "6",
    gsrlimit: "5",
    prop: "imageinfo",
    iiprop: "url|mime",
    iiurlwidth: "800",
  }).toString();
  const res = await request(url, {
    headers: {
      "User-Agent": "IntelligentUI-LocalDemo/1.0 (Wikimedia thumbnail search)",
    },
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!res.ok) throw Error("图片服务不可用");
  const data = await res.json();
  if (data.error) throw Error("图片服务繁忙");
  for (const page of (
    Object.values(data.query?.pages ?? {}) as {
      title: string;
      index: number;
      imageinfo?: { mime: string; thumburl: string }[];
    }[]
  ).sort((a, b) => a.index - b.index)) {
    const img = page.imageinfo?.[0];
    if (!img?.thumburl || !/^image\/(png|jpeg|webp)$/.test(img.mime)) continue;
    const target = new URL(img.thumburl);
    if (
      !["https://upload.wikimedia.org", "https://thumb.wikimedia.org"].includes(
        target.origin,
      ) ||
      target.username ||
      target.password ||
      !target.pathname.startsWith("/wikipedia/commons/")
    )
      continue;
    target.search = "";
    const image = {
      src: target.href,
      title: page.title,
      credit:
        "https://commons.wikimedia.org/wiki/" + encodeURIComponent(page.title),
    };
    cache.set(query, { until: Date.now() + 300000, image });
    if (cache.size > 100) cache.delete(cache.keys().next().value!);
    return image;
  }
}
