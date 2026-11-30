import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  if (process.env.SITE_INDEX === "no") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/settings", "/automations", "/login"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
