import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Play, Pause, RotateCcw } from "lucide-react";

function generator(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function draw(
  ctx: CanvasRenderingContext2D,
  minutes: number,
  scenery: HTMLImageElement[],
) {
  const rnd = generator(431),
    w = ctx.canvas.width,
    h = ctx.canvas.height,
    cx = w * 0.476,
    cy = h * 0.375;
  ctx.drawImage(scenery[0], 0, 0);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 1820; i++) {
    const a = rnd() * Math.PI * 2,
      r = 8 + Math.pow(rnd(), 0.63) * w * 0.61;
    const b = rnd() ** 4,
      color = rnd();
    ctx.strokeStyle =
      color < 0.16
        ? "#ffc486"
        : color < 0.48
          ? "#89bdff"
          : color < 0.72
            ? "#b6ceff"
            : "#fff9ec";
    ctx.lineWidth = 0.5 + b * 1.65;
    ctx.globalAlpha = (0.07 + b * 0.57) * Math.min(1, r / 95);
    ctx.beginPath();
    ctx.arc(cx, cy, r, a, a + (minutes * Math.PI) / 720 + 0.003);
    ctx.stroke();
    if (b > 0.64) {
      ctx.lineWidth = 5;
      ctx.globalAlpha *= 0.15;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22);
  halo.addColorStop(0, "white");
  halo.addColorStop(0.12, "#abcfff");
  halo.addColorStop(1, "#527ddd00");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 22, cy - 22, 44, 44);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(scenery[1], 0, 0);
}
const scenery = ["/sky.webp", "/ridge.webp"].map((src) => {
  const image = new Image();
  image.src = src;
  return image;
});
const loaded = Promise.all(scenery.map((image) => image.decode()));
export function Sky({
  minutes,
  change,
}: {
  minutes: number;
  change: (x: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    wrap = useRef<HTMLDivElement>(null);
  const [playing, play] = useState(false),
    [large, expand] = useState(false);
  useEffect(() => {
    const c = ref.current!;
    void loaded.then(() => draw(c.getContext("2d")!, minutes, scenery));
  }, [minutes]);
  useEffect(() => {
    const resize = () => expand(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", resize);
    return () => document.removeEventListener("fullscreenchange", resize);
  }, []);
  useEffect(() => {
    if (!playing) return;
    if (minutes >= 360) {
      play(false);
      return;
    }
    const id = setTimeout(() => change(minutes + 5), 95);
    return () => clearTimeout(id);
  }, [playing, minutes]);
  return (
    <div ref={wrap} className="sky">
      <canvas
        ref={ref}
        width={1600}
        height={688}
        aria-label={`Simulated star trails around Polaris with a ${minutes}-minute exposure`}
      />
      <span className="pole">Polaris</span>
      <button
        className="glass expand"
        aria-label={large ? "Exit full screen" : "Full screen"}
        onClick={() =>
          large ? document.exitFullscreen() : wrap.current?.requestFullscreen()
        }
      >
        {large ? <Minimize2 /> : <Maximize2 />}
      </button>
      <div className="playbar">
        <button
          className="glass"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            if (minutes >= 360) change(0);
            play(!playing);
          }}
        >
          {playing ? (
            <Pause fill="white" />
          ) : minutes >= 360 ? (
            <RotateCcw />
          ) : (
            <Play fill="white" />
          )}
        </button>
        <span>{(minutes / 4).toFixed(1)}°</span>
      </div>
    </div>
  );
}
