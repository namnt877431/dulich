import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Lexend } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";
import { SWRegister } from "@/components/pwa/sw-register";
import { INSTALL_CAPTURE_SCRIPT } from "@/lib/pwa-install";

// Be Vietnam Pro: kiểu chữ thiết kế cho tiếng Việt, dấu rõ và cân.
const beVietnam = Be_Vietnam_Pro({
  variable: "--font-app",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

// Lexend: nét tròn, dùng cho tiêu đề và các con số lớn.
const lexend = Lexend({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Nền tràn tới mép màn hình; các thanh neo đáy dùng safe-area để né vạch Home
  viewportFit: "cover",
  // Bàn phím Android thu nhỏ trang, nên nút ở đáy hộp thoại không bị che
  interactiveWidget: "resizes-content",
  themeColor: "#FF9F63",
};

export const metadata: Metadata = {
  applicationName: "Du Lịch Zi Zu",
  appleWebApp: { capable: true, title: "Du Lịch ZiZu", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://dulichzizu.cv"
  ),
  title: "Du Lịch - Lập Kế Hoạch Chuyến Đi",
  description:
    "Lập kế hoạch chuyến đi, sắp xếp lịch trình và khám phá điểm đến cùng Du Lịch.",
  openGraph: {
    title: "Du Lịch - Lập Kế Hoạch Chuyến Đi",
    description:
      "Lập kế hoạch chuyến đi, sắp xếp lịch trình và khám phá điểm đến cùng Du Lịch.",
    siteName: "Du Lịch",
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Du Lịch - Lập Kế Hoạch Chuyến Đi",
    description:
      "Lập kế hoạch chuyến đi, sắp xếp lịch trình và khám phá điểm đến cùng Du Lịch.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnam.variable} ${lexend.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col"
        style={{ fontFamily: "var(--font-app), sans-serif" }}
        suppressHydrationWarning
      >
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
        <SWRegister />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
