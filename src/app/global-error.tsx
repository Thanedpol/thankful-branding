"use client";

/**
 * Last line of defence: the root layout itself failed, so none of the site's
 * styles or fonts are available. Kept to plain inline styles on purpose.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="th">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 24,
          textAlign: "center",
          background: "#05070f",
          color: "#e6ecff",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1 style={{ fontSize: 28, margin: 0 }}>เว็บไซต์โหลดไม่สำเร็จ</h1>
        <p style={{ margin: 0, opacity: 0.7 }}>ลองใหม่อีกครั้งในอีกสักครู่</p>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: "10px 20px",
            borderRadius: 8,
            border: "1px solid #5ee1ff",
            background: "transparent",
            color: "#5ee1ff",
            cursor: "pointer",
            fontSize: 15,
          }}
        >
          ลองอีกครั้ง
        </button>
        {error.digest && (
          <p style={{ margin: 0, fontSize: 11, opacity: 0.5 }}>ref: {error.digest}</p>
        )}
      </body>
    </html>
  );
}
