import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    // Search result pages are endless and thin; the API is for programs.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/pt/search", "/en/search"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
