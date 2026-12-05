import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0A0A0A",
          borderRadius: 40,
        }}
      >
        <svg
          width="124"
          height="124"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M8.5 8.5H23.5V11.75L13.75 20.25H23.5V23.5H8.5V20.25L18.25 11.75H8.5V8.5Z"
            fill="#FFFFFF"
          />
          <rect
            x="8.5"
            y="13.75"
            width="3.25"
            height="4.5"
            fill="#FFFFFF"
            fillOpacity="0.35"
          />
        </svg>
      </div>
    ),
    size,
  );
}
