import type { MetadataRoute } from "next";
import { getAppUrl } from "@/config/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/manager", "/staff", "/dashboard", "/api/", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/booking/confirmation"],
      },
    ],
    sitemap: `${getAppUrl()}/sitemap.xml`,
  };
}
