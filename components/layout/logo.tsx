import Link from "next/link";
import Image from "next/image";

import logoSource from "@/src/assets/images/zapsters-logo.png";
import { cn } from "@/lib/utils";

export type LogoProps = {
  variant?: "default" | "light" | "dark" | "icon-only";
  size?: "sm" | "md" | "lg" | number;
  linkTo?: string | null;
  className?: string;
  eager?: boolean;
};

const sizeClasses = {
  sm: "h-8 w-auto",
  md: "h-10 w-auto",
  lg: "h-14 w-auto",
} as const;

/** Branded logo primitive. The PNG is currently the only supplied variant. */
export function Logo({
  variant = "default",
  size = "md",
  linkTo = "/",
  className,
  eager = false,
}: LogoProps) {
  const heightClassName =
    typeof size === "number" ? "w-auto" : sizeClasses[size];
  const imageStyle = typeof size === "number" ? { height: size } : undefined;

  // The PNG has wide transparent padding: the mark sits at x178 y50, 266x267
  // of 613x407. Crop to it so the height classes size the mark, not the margin.
  const image = (
    <span
      className={cn("relative block aspect-[266/267] overflow-hidden", heightClassName)}
      style={imageStyle}
    >
      <Image
        src={logoSource}
        width={logoSource.width}
        height={logoSource.height}
        alt="Zapsters Logo"
        sizes="160px"
        loading={eager ? "eager" : "lazy"}
        priority={eager}
        decoding="async"
        data-variant={variant}
        className="absolute left-[-66.9%] top-[-18.7%] h-auto w-[230.5%] max-w-none"
      />
    </span>
  );

  if (linkTo === null) {
    return <span className={cn("inline-flex shrink-0", className)}>{image}</span>;
  }

  return (
    <Link
      href={linkTo}
      aria-label="Zapsters - Home"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      {image}
    </Link>
  );
}