"use client";

import Link from "next/link";

import { BlockGround, ColorBlocks } from "@/components/shared/color-blocks";
import { Wordmark } from "@/components/shared/wordmark";
import { Button } from "@/components/ui/button";
import { trackConversion } from "@/lib/analytics";

/** The public landing hero from docs/design/hero-prototype.dc.html. */
export function HeroSection() {
  return (
    <section className="relative isolate flex flex-col items-center justify-center gap-9 overflow-hidden px-4 py-14 min-[700px]:min-h-[640px] lg:min-h-[calc(100dvh-72px)]">
      <BlockGround />
      <ColorBlocks shape="stepped" className="left-[4%] top-[7%]" />
      <ColorBlocks shape="scatter" className="left-[15%] top-[4%] min-[700px]:max-xl:hidden" />
      <ColorBlocks shape="post" className="left-[68%] top-[6%]" />
      <ColorBlocks shape="hook" className="right-[16%] top-[12%] min-[700px]:max-xl:hidden" />
      <ColorBlocks shape="bar" className="right-[6%] top-[8%]" />
      <ColorBlocks shape="zigzag" className="bottom-[9%] left-[12%]" />
      <ColorBlocks shape="brick" className="bottom-[20%] left-[18%] min-[700px]:max-xl:hidden" />
      <ColorBlocks shape="hop" className="bottom-[20%] right-[17%] min-[700px]:max-xl:hidden" />
      <ColorBlocks shape="ell" className="bottom-[11%] right-[9%]" />

      <div className="w-full">
        <Wordmark />
      </div>
      <div className="text-center">
        <h1 className="font-display text-[1.375rem] font-semibold leading-snug">Learn it. Build it. Prove it.</h1>
        <p className="mt-1.5 text-base text-muted-foreground">Hands-on tech courses with verifiable credentials.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/learning-paths" onClick={() => trackConversion("hero_start_learning", "landing_hero")}>
            Explore learning paths
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/courses">Browse courses</Link>
        </Button>
      </div>
    </section>
  );
}
