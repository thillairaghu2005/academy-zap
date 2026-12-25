import { ColorBlocks } from "@/components/shared/color-blocks";

const layouts = [
  [["stepped", "left-6 top-0"], ["ell", "bottom-0 right-8"]],
  [["bar", "left-8 top-0"], ["stepped", "bottom-0 right-6"]],
  [["zigzag", "right-10 top-0"], ["ell", "bottom-0 left-0"]],
  [["ell", "right-0 top-6"], ["bar", "bottom-0 left-10"]],
] as const;

/** Flat colour-block artwork, picked from the course id so a course always looks the same. */
export function CourseThumbnail({ courseId }: { courseId: string }) {
  const hash = [...courseId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <div aria-hidden="true" className="relative aspect-[2/1] w-full overflow-hidden border-b border-border bg-surface-3">
      {layouts[hash % layouts.length]!.map(([shape, position]) => (
        // `block` overrides the component's hide-on-phones default: here the blocks are the image.
        <ColorBlocks key={shape} shape={shape} className={`block ${position}`} />
      ))}
    </div>
  );
}
