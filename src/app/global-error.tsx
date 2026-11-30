"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f3efe6", color: "#1b2430", fontFamily: "Georgia, serif" }}>
        <main style={{ maxWidth: 560, margin: "10vh auto", padding: 24 }}>
          <h1 style={{ fontSize: 40, fontWeight: 500 }}>Something went wrong</h1>
          <p>The page could not be loaded.</p>
          <button type="button" onClick={reset} style={{ marginTop: 16, border: 0, borderRadius: 999, background: "#1b3048", color: "white", padding: "8px 16px" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
