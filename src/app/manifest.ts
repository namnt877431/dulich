import type { MetadataRoute } from "next";

/** Khai báo để cài lên màn hình chính như một ứng dụng. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Du Lịch Zi Zu",
    short_name: "Du Lịch ZiZu",
    description: "Lịch trình, bản đồ, đồ cần mang và chi phí của cả nhóm ở cùng một chỗ.",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFE3CB",
    theme_color: "#FF9F63",
    categories: ["travel"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android dùng hình này cho cả màn chào; nền hình trùng background_color nên chỉ thấy logo tròn
      { src: "/icons/maskable-round-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
