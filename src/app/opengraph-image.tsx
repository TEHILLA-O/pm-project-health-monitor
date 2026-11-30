import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "ProjectHub daily project health";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1b3048",
          color: "#f3efe6",
          padding: 80,
        }}
      >
        <div style={{ fontSize: 28, color: "#c6a15a" }}>Marlow and Pine</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 84, lineHeight: 1 }}>ProjectHub</div>
          <div style={{ fontSize: 36 }}>Daily project health for the studio</div>
        </div>
      </div>
    ),
    size,
  );
}
