import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KUBIFO",
    short_name: "KUBIFO",
    description:
      "KUBIFO dernek yönetim, öğretmen ve veli portalı.",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#264253",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/kubifo-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/kubifo-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/kubifo-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}