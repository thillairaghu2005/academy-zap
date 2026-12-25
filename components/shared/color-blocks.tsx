import { cn } from "@/lib/utils";

/* Touching 22px blocks: [x, y, width, height, fill]. See docs/design-system.md. */
const shapes = {
  stepped: [[0, 0, 22, 22, "fill-block-orange"], [22, 22, 22, 22, "fill-block-amber"]],
  bar: [[0, 0, 22, 70, "fill-block-ink"], [22, 70, 22, 22, "fill-block-teal"]],
  zigzag: [
    [22, 0, 22, 22, "fill-block-teal"],
    [0, 22, 22, 22, "fill-block-teal"],
    [22, 44, 22, 22, "fill-block-pine"],
    [0, 66, 22, 22, "fill-block-teal"],
  ],
  ell: [[22, 0, 88, 22, "fill-block-plum"], [0, 22, 22, 22, "fill-block-violet"]],
} as const;

/** Decorative colour blocks. Position with className; hidden on phones. */
export function ColorBlocks({ shape, className }: { shape: keyof typeof shapes; className?: string }) {
  const rects = shapes[shape];
  const width = Math.max(...rects.map(([x, , w]) => x + w));
  const height = Math.max(...rects.map(([, y, , h]) => y + h));
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("pointer-events-none absolute hidden min-[700px]:block", className)}
    >
      {rects.map(([x, y, w, h, fill]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} className={fill} />
      ))}
    </svg>
  );
}

/** Flat Z-and-blocks artwork tile used in the navbar menu. */
export function ZArtwork() {
  return (
    <svg viewBox="0 0 220 200" aria-hidden="true" className="block h-auto w-full rounded-lg bg-background">
      <path d="M69.8 148V130.6L117.2 66.5H72V48.6H143.6V66L95.3 130.1H145.4V148Z" className="fill-brand" />
      <rect x="22" y="22" width="22" height="22" className="fill-block-orange" />
      <rect x="44" y="44" width="22" height="22" className="fill-block-amber" />
      <rect x="176" y="30" width="22" height="66" className="fill-block-ink" />
      <rect x="154" y="96" width="22" height="22" className="fill-block-teal" />
      <rect x="44" y="166" width="88" height="22" className="fill-block-plum" />
      <rect x="22" y="144" width="22" height="22" className="fill-block-violet" />
    </svg>
  );
}
