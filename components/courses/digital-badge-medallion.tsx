"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DigitalBadgeMedallionProps {
  category: string;
  level: string;
  credentialId?: string;
  issuer?: string;
  className?: string;
  showShadow?: boolean;
}

/**
 * Monochrome Zapsters Academy Digital Credential Emblem.
 *
 * Uses crisp architectural geometry, single-color contrast tokens,
 * and clean vector typography with zero multicolor gradients or glow effects.
 */
export function DigitalBadgeMedallion({
  category,
  level = "Foundational",
  credentialId: _credentialId,
  issuer = "Zapsters Academy",
  className,
  showShadow = false,
}: DigitalBadgeMedallionProps) {
  const uniqueId = React.useId().replace(/:/g, "_");
  const topCurveId = `topCurve_${uniqueId}`;
  const bottomCurveId = `bottomCurve_${uniqueId}`;

  const cleanCategory = (category || "Technology").trim();
  const cleanLevel = (level || "Foundational").trim();

  const headerText = React.useMemo(() => {
    const raw = (issuer || "Zapsters Academy").trim().toUpperCase();
    if (raw.includes("ZAPSTER")) {
      return "ZAPSTERS ACADEMY";
    }
    return raw.length > 18 ? `${raw.slice(0, 16)}…` : raw;
  }, [issuer]);

  return (
    <div
      className={cn(
        "relative flex items-center justify-center select-none",
        className,
      )}
    >
      <svg
        viewBox="0 0 220 250"
        className={cn(
          "h-full w-full",
          showShadow && "drop-shadow-sm",
        )}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <path id={topCurveId} d="M 38,72 Q 110,34 182,72" fill="none" />
          <path id={bottomCurveId} d="M 50,176 Q 110,208 170,176" fill="none" />
        </defs>

        {/* Outer monochrome frame */}
        <polygon
          points="110,8 206,63 206,177 110,232 14,177 14,63"
          fill="#18181B"
          stroke="#52525B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Inner surface */}
        <polygon
          points="110,16 198,67 198,173 110,224 22,173 22,67"
          fill="#09090B"
          stroke="#3F3F46"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Precision architectural hairline */}
        <polygon
          points="110,24 190,71 190,169 110,216 30,169 30,71"
          fill="none"
          stroke="#52525B"
          strokeWidth="0.75"
          strokeOpacity="0.6"
          strokeLinejoin="round"
        />

        {/* Top header */}
        <text
          fill="#D4D4D8"
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="2.2"
          style={{ fontFamily: "var(--font-heading, system-ui, sans-serif)" }}
        >
          <textPath href={`#${topCurveId}`} startOffset="50%" textAnchor="middle">
            {headerText}
          </textPath>
        </text>

        {/* Central Zapsters Z monogram */}
        <g transform="translate(110, 102)">
          <circle
            cx="0"
            cy="0"
            r="26"
            fill="#18181B"
            stroke="#52525B"
            strokeWidth="1.25"
          />
          <path
            d="M-11,-11 H11 V-6.5 L-3.5,6.5 H11 V11 H-11 V6.5 L3.5,-6.5 H-11 Z"
            fill="#FAFAFA"
          />
        </g>

        {/* Category label */}
        <text
          x="110"
          y="150"
          textAnchor="middle"
          fill="#FAFAFA"
          fontSize="10.5"
          fontWeight="600"
          letterSpacing="0.8"
          style={{ fontFamily: "var(--font-heading, system-ui, sans-serif)" }}
        >
          {cleanCategory.toUpperCase()}
        </text>

        {/* Level pill */}
        <g transform="translate(110, 170)">
          <rect
            x="-52"
            y="-10"
            width="104"
            height="20"
            rx="6"
            fill="#27272A"
            stroke="#52525B"
            strokeWidth="1"
          />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fill="#FAFAFA"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="1.4"
            style={{ fontFamily: "var(--font-body, system-ui, sans-serif)" }}
          >
            {cleanLevel.toUpperCase()}
          </text>
        </g>

        {/* Bottom verification label */}
        <text
          fill="#A1A1AA"
          fontSize="7.5"
          fontWeight="600"
          letterSpacing="1.8"
          style={{ fontFamily: "var(--font-body, system-ui, sans-serif)" }}
        >
          <textPath href={`#${bottomCurveId}`} startOffset="50%" textAnchor="middle">
            VERIFIED CREDENTIAL
          </textPath>
        </text>
      </svg>
    </div>
  );
}
