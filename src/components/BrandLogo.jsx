export default function BrandLogo({ size = 36, subtitle = "Admin Console" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <img
        src="/logo.jpg"
        alt="ONEBILLION"
        width={size}
        height={size}
        style={{
          borderRadius: "50%",
          objectFit: "cover",
          boxShadow: "0 4px 14px rgba(201, 163, 74, 0.25)",
          flexShrink: 0,
        }}
      />
      <div>
        <div
          style={{
            fontWeight: 800,
            letterSpacing: "0.08em",
            fontSize: 15,
            background: "linear-gradient(90deg, #e8d29b, #c9a34a)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          ONEBILLION
        </div>
        {subtitle && (
          <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.03em" }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
