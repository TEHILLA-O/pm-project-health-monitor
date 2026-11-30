import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  const paths = ["", "/projects", "/tasks", "/reports", "/assistant"];
  return paths.map((path) => ({
    url: `${base}${path || "/"}`,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.6,
  }));
}
