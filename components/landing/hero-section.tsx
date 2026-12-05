"use client";

import Link from "next/link";
import Image from "next/image";
import { m as motion, useReducedMotion, type Variants } from "framer-motion";
import { Check } from "lucide-react";

import { TextReveal } from "@/components/motion/text-reveal";
import { motionDurations, motionEasings, motionSprings } from "@/components/motion/motion-tokens";
import { Button } from "@/components/ui/button";
import heroImage from "@/src/assets/images/hero.png";
import { trackConversion } from "@/lib/analytics";

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: {
    opacity: 1,
    y: 0,
    // Critically damped, no overshoot on text (§4); hints upward (§8).
    transition: motionSprings.default,
  },
};

/** The public landing hero: character illustration alongside the headline. */
export function HeroSection() {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <section className="relative isolate overflow-hidden bg-background text-foreground">
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12 lg:px-10 lg:py-10">
        <motion.div
          initial={reducedMotion ? false : "hidden"}
          animate={reducedMotion ? undefined : "show"}
          variants={containerVariants}
          className="relative z-10 max-w-2xl"
        >
          <motion.p
            variants={itemVariants}
            className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          >
            Zapsters Academy
          </motion.p>
          <motion.h1
            variants={itemVariants}
            className="mt-3 max-w-2xl font-display font-bold text-h1"
          >
            <TextReveal text="Learn the technology." mode="words" delay={0.05} />{" "}
            <span className="inline-block overflow-hidden align-bottom">
              <motion.span
                initial={reducedMotion ? false : { opacity: 0, y: "100%" }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: motionDurations.slow, ease: motionEasings.out, delay: 0.35 }}
                className="inline-block text-foreground"
              >
                Build the capability. Prove the skill.
              </motion.span>
            </span>
          </motion.h1>
          <motion.p variants={itemVariants} className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-[17px] sm:leading-8">
            Structured learning paths, browser-based sandboxes, a deterministic code judge, and verifiable skill credentials built for serious practitioners.
          </motion.p>
          <motion.div variants={itemVariants} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/learning-paths" onClick={() => trackConversion("hero_start_learning", "landing_hero")}>
                Explore learning paths
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/courses">Browse course catalog</Link>
            </Button>
          </motion.div>
          <motion.div variants={itemVariants} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-2"><Check className="size-3.5 text-foreground" /> Role-based pathways</span>
            <span className="inline-flex items-center gap-2"><Check className="size-3.5 text-foreground" /> Hands-on labs &amp; judge</span>
            <span className="inline-flex items-center gap-2"><Check className="size-3.5 text-foreground" /> Verifiable credentials</span>
          </motion.div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-center w-full">
          <div className="w-full max-w-[500px] mx-auto flex justify-center">
            <Image 
              src={heroImage} 
              alt="Interactive learning environment" 
              priority 
              fetchPriority="high"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 500px"
              quality={80}
              className="w-full h-auto object-contain drop-shadow-2xl" 
            />
          </div>
        </div>
      </div>
    </section>
  );
}