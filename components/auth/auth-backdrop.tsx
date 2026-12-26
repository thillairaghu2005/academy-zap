import * as React from "react";

import { BlockGround, ColorBlocks } from "@/components/shared/color-blocks";

/** Underlined so it reads as a link without colour; 44px target. */
export const authLinkClass =
  "inline-flex min-h-11 items-center rounded-md px-1 font-medium text-primary underline underline-offset-4";

/** Shared auth screen ground: one centred card, colour blocks around the edges. */
export function AuthBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-12">
      <BlockGround />
      <ColorBlocks shape="stepped" className="left-[5%] top-10" />
      <ColorBlocks shape="bar" className="right-[5%] top-[18%]" />
      <ColorBlocks shape="ell" className="bottom-8 left-[2%]" />
      <ColorBlocks shape="zigzag" className="bottom-[14%] right-[5%]" />
      <div className="relative w-full max-w-md">{children}</div>
    </main>
  );
}
