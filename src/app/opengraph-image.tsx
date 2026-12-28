import { ImageResponse } from "next/og";

export const alt = "LinkHub — Everything you do, one link";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
          backgroundColor: "#080808",
          color: "#F4F2EE",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(244,242,238,0.22)",
            paddingBottom: "22px",
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#FF2A1F" }} />
            <span>LINKHUB</span>
            <span style={{ color: "#FF2A1F" }}>/</span>
            <span style={{ color: "rgba(244,242,238,0.58)" }}>ONE URL</span>
          </div>
          <span style={{ color: "rgba(244,242,238,0.58)", fontSize: 16 }}>PASSWORDLESS · ZERO TRACKING</span>
        </div>

        {/* Center poster headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0px", marginTop: "-10px" }}>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 900, lineHeight: 0.88, letterSpacing: "-0.05em" }}>
            EVERYTHING
          </div>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 900, lineHeight: 0.88, letterSpacing: "-0.05em" }}>
            <span>YOU DO</span>
            <span style={{ color: "#FF2A1F" }}>.</span>
          </div>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 900, lineHeight: 0.88, letterSpacing: "-0.05em" }}>
            <span>ONE LINK</span>
            <span style={{ color: "#FF2A1F" }}>.</span>
          </div>
        </div>

        {/* Bottom 4-column index */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(244,242,238,0.22)",
            paddingTop: "22px",
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          <div style={{ display: "flex", gap: "10px" }}>
            <span style={{ color: "#FF2A1F" }}>01</span>
            <span>PROJECTS</span>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <span style={{ color: "#FF2A1F" }}>02</span>
            <span>MUSIC</span>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <span style={{ color: "#FF2A1F" }}>03</span>
            <span>SOCIAL</span>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <span style={{ color: "#FF2A1F" }}>04</span>
            <span>PHOTOS</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
