import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
function generator(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function layers(w: number, h: number) {
  const rnd = generator(235),
    canvas = () => {
      const c = createCanvas(w, h);
      return c.getContext("2d")!;
    };
  const sky = canvas(),
    ridge = canvas();
  const light = sky.createRadialGradient(
    w * 0.6,
    h * 1.24,
    0,
    w * 0.6,
    h * 1.1,
    h * 1.14,
  );
  [
    "#fdb279",
    "#ce978f",
    "#6c7094",
    "#344f7a",
    "#172e55",
    "#0c1b39",
    "#050e23",
  ].forEach((c, i) =>
    light.addColorStop([0, 0.2, 0.29, 0.425, 0.61, 0.8, 1][i], c),
  );
  sky.fillStyle = light;
  sky.fillRect(0, 0, w, h);
  const noise = Array.from({ length: 65536 }, () => rnd() - 0.5);
  function field(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      dx = x - a,
      dy = y - b;
    const at = (i: number, j: number) => noise[(i + j * 257) & 65535];
    return (
      (1 - dy) * ((1 - dx) * at(a, b) + dx * at(a + 1, b)) +
      dy * ((1 - dx) * at(a, b + 1) + dx * at(a + 1, b + 1))
    );
  }
  const pixels = sky.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f =
        (field(x / 78, y / 75) * 13 +
          field(x / 28, y / 29) * 8 +
          field(x / 12, y / 10) * 5 +
          field(x / 4, y / 5) * 4) *
          (1.4 - y / h) +
        (rnd() - 0.5) * 9;
      for (let j = 0; j < 3; j++) pixels.data[(y * w + x) * 4 + j] += f;
    }
  sky.putImageData(pixels, 0, 0);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w,
      y = rnd() * h;
    sky.fillStyle = `rgba(213,231,255,${rnd() ** 3 * 0.75})`;
    sky.fillRect(x, y, rnd() * 1.8 + 0.5, 1.6);
  }
  function mountain(profile: number[], base: string, depth: number) {
    const heights: number[] = [];
    for (let x = 0; x <= w; x++) {
      const t = (x / w) * (profile.length - 1),
        i = Math.floor(t),
        k = t - i;
      const rough =
        field(x / 54, depth) * 34 +
        field(x / 15, depth) * 14 +
        field(x / 5, depth) * 7 +
        field(x / 2, depth) * 4;
      const y =
        h * ((1 - k) * profile[i] + k * (profile[i + 1] ?? profile[i])) + rough;
      heights.push(y);
      ridge.fillStyle = base;
      ridge.fillRect(x, y, 1, h);
    }
    if (depth < 3) {
      for (let x = 0; x < w; x++) {
        const y = heights[x];
        for (let k = 0; k < h - y; k += 1) {
          const j = Math.max(
            0,
            Math.min(
              w - 1,
              Math.floor(x + k * 0.44 + field(x / 23, k / 24) * 18),
            ),
          );
          const light =
            (heights[Math.min(w, j + 6)] - heights[Math.max(0, j - 6)]) / 12;
          const snow =
            field(j / 17, k / 20) +
            field(x / 5, k / 6) * 0.7 +
            rnd() * 0.38 +
            light * 0.5 -
            k / 90;
          if (snow > 0.13) {
            ridge.fillStyle = `rgba(167,179,210,${Math.min(0.76, snow * 0.48) * Math.max(0, 1 - k / 110)})`;
            ridge.fillRect(x, y + k, 1, 1);
          }
        }
      }
    } else {
      for (let i = 0; i < w * 1.5; i++) {
        const x = Math.floor(rnd() * w),
          y = heights[x] + 10;
        const size =
          (rnd() ** 3 * 42 + 12) *
          (depth - 2) *
          (0.45 + 1.8 * Math.abs(x / w - 0.5));
        ridge.fillStyle = base;
        ridge.fillRect(x, y - size, 1.5, size);
        for (let r = 0; r < 26; r++) {
          const q = r / 26,
            yy = y - size * (1 - q),
            dx = (rnd() + 0.45) * size * 0.11 * q;
          ridge.beginPath();
          ridge.moveTo(x, yy - 5);
          ridge.lineTo(x + dx, yy + dx * 0.65);
          ridge.lineTo(x - dx, yy + dx * 0.54);
          ridge.fill();
        }
      }
    }
  }
  mountain(
    [
      0.82, 0.79, 0.71, 0.8, 0.77, 0.72, 0.8, 0.81, 0.75, 0.7, 0.78, 0.62, 0.76,
      0.68, 0.8,
    ],
    "#293858",
    1,
  );
  mountain(
    [
      0.74, 0.69, 0.74, 0.64, 0.72, 0.81, 0.86, 0.84, 0.8, 0.76, 0.8, 0.84,
      0.83, 0.75, 0.71, 0.63, 0.54, 0.7, 0.73, 0.62,
    ],
    "#112341",
    2,
  );
  mountain(
    [0.78, 0.84, 0.89, 0.92, 0.94, 0.91, 0.87, 0.83, 0.78],
    "#09152c",
    3,
  );
  mountain([0.85, 0.91, 0.99, 1.02, 0.98, 0.94, 0.89], "#030916", 4);
  return [sky.canvas, ridge.canvas];
}

const [sky, ridge] = layers(1600, 688);
writeFileSync("public/sky.webp", sky.toBuffer("image/webp", 91));
writeFileSync("public/ridge.webp", ridge.toBuffer("image/webp", 95));
