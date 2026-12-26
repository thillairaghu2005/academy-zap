import { cn } from "@/lib/utils";

type Block = readonly [x: number, y: number, width: number, height: number, fill: string];

/* Touching blocks on a 22px unit. See docs/design-system.md. */
const shapes = {
  stepped: [
    [0, 0, 22, 22, "fill-block-orange"],
    [22, 22, 22, 22, "fill-block-amber"],
    [44, 44, 22, 22, "fill-block-amber"],
  ],
  scatter: [
    [66, 0, 44, 22, "fill-block-plum"],
    [22, 22, 22, 22, "fill-block-violet"],
    [44, 44, 22, 22, "fill-block-violet"],
    [0, 66, 44, 22, "fill-block-teal"],
  ],
  post: [[0, 0, 22, 66, "fill-block-plum"], [22, 66, 22, 22, "fill-block-violet"]],
  bar: [[0, 0, 22, 70, "fill-block-ink"], [22, 70, 22, 22, "fill-block-teal"]],
  hook: [
    [0, 0, 22, 22, "fill-block-pine"],
    [22, 0, 44, 22, "fill-block-orange"],
    [44, 22, 22, 22, "fill-block-orange"],
    [66, 44, 22, 22, "fill-block-amber"],
  ],
  zigzag: [
    [22, 0, 22, 22, "fill-block-teal"],
    [0, 22, 22, 22, "fill-block-teal"],
    [22, 44, 22, 22, "fill-block-pine"],
    [0, 66, 22, 22, "fill-block-teal"],
  ],
  brick: [
    [0, 0, 22, 22, "fill-block-amber"],
    [22, 0, 22, 22, "fill-block-orange"],
    [22, 22, 22, 22, "fill-block-amber"],
    [44, 22, 22, 22, "fill-block-orange"],
  ],
  hop: [
    [0, 0, 22, 22, "fill-block-orange"],
    [32, 0, 22, 22, "fill-block-teal"],
    [54, 22, 22, 22, "fill-block-ink"],
  ],
  ell: [[22, 0, 88, 22, "fill-block-plum"], [0, 22, 22, 22, "fill-block-violet"]],
} satisfies Record<string, readonly Block[]>;

/** Depth of the darker bottom edge that makes a block look raised. */
const LIP = 3;

/** Edges first, faces on top, so a block resting on another hides the edge between them. */
function RaisedBlocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <g className="drop-shadow-[0_4px_4px_rgb(34_39_43/0.2)]">
      {blocks.map(([x, y, w, h, fill]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y + LIP} width={w} height={h} rx={1} className={fill} />
          <rect x={x} y={y + LIP} width={w} height={h} rx={1} className="fill-black/25" />
        </g>
      ))}
      {blocks.map(([x, y, w, h, fill]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={1} className={fill} />
      ))}
    </g>
  );
}

/** Decorative raised blocks. Position with className; hidden on phones. */
export function ColorBlocks({ shape, className }: { shape: keyof typeof shapes; className?: string }) {
  const blocks: readonly Block[] = shapes[shape];
  const width = Math.max(...blocks.map(([x, , w]) => x + w));
  const height = Math.max(...blocks.map(([, y, , h]) => y + h)) + LIP;
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("pointer-events-none absolute hidden overflow-visible min-[700px]:block", className)}
    >
      <RaisedBlocks blocks={blocks} />
    </svg>
  );
}

/**
 * Dot patches and thin diagonal lines behind a section; hidden on phones.
 * The parent needs `relative isolate overflow-hidden`.
 */
export function BlockGround() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden min-[700px]:block">
      <div className="dot-grid absolute left-[12.5%] top-[14%] h-[18%] w-40" />
      <div className="dot-grid absolute right-0 top-0 h-[46%] w-[30%] mask-l-from-40%" />
      <div className="dot-grid absolute bottom-0 left-0 h-[52%] w-[30%] mask-r-from-40%" />
      <div className="dot-grid absolute bottom-[16%] right-[14%] h-[18%] w-40" />
      {/* The mask fades the lines out in the middle, where the text sits. */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_center,transparent_22%,black_45%)]"
      >
        <path
          d="M3 0L28 100M0 42L33 0M23 81L77 7M75 0L100 97M69 100L100 57"
          vectorEffect="non-scaling-stroke"
          className="fill-none stroke-lattice"
        />
      </svg>
    </div>
  );
}

/** Z-and-blocks artwork tile used in the navbar menu. */
export function ZArtwork() {
  return (
    <svg viewBox="0 0 220 200" aria-hidden="true" className="block h-auto w-full rounded-lg bg-background">
      <path d="M12 0L128 200M0 84L146 0M110 200L220 136" className="fill-none stroke-lattice" />
      <path d="M69.8 148V130.6L117.2 66.5H72V48.6H143.6V66L95.3 130.1H145.4V148Z" className="fill-brand" />
      <RaisedBlocks
        blocks={[
          [22, 22, 22, 22, "fill-block-orange"],
          [44, 44, 22, 22, "fill-block-amber"],
          [176, 30, 22, 66, "fill-block-ink"],
          [154, 96, 22, 22, "fill-block-teal"],
          [44, 166, 88, 22, "fill-block-plum"],
          [22, 144, 22, 22, "fill-block-violet"],
        ]}
      />
    </svg>
  );
}
