import type { Metadata, Viewport } from "next";
import { Sora, Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../context/auth-context";
import LayoutWrapper from "../components/layout-wrapper";
import { Toaster } from "sonner";
import { siteConfig } from "../lib/siteConfig";

const sora = Sora({
    subsets: ["latin"],
    variable: "--font-sora",
    weight: ["600", "700"],
});

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
    weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
    metadataBase: new URL(siteConfig.url),
    title: {
        default: siteConfig.title,
        template: `%s | ${siteConfig.name}`,
    },
    description: siteConfig.description,
    keywords: [...siteConfig.keywords],
    authors: [{ name: "Mihir Nagda", url: siteConfig.socialLinks.website }],
    creator: "Mihir Nagda",
    manifest: "/site.webmanifest",
    icons: {
        icon: [
            { url: "/icon.svg", type: "image/svg+xml" },
            { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
            { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
            { url: "/favicon.ico" },
        ],
        apple: "/apple-touch-icon.png",
    },
    appleWebApp: {
        capable: true,
        statusBarStyle: "black-translucent",
        title: siteConfig.name,
    },
    openGraph: {
        type: "website",
        locale: siteConfig.locale,
        url: siteConfig.url,
        title: siteConfig.title,
        description: siteConfig.description,
        siteName: siteConfig.name,
        images: [
            {
                url: siteConfig.images.og,
                width: 1200,
                height: 630,
                alt: "Offset | Card Liability Tracker",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: siteConfig.title,
        description: siteConfig.description,
        creator: "@kyayaar_mihir",
        images: [siteConfig.images.og],
    },
    robots: {
        index: true,
        follow: true,
    },
};

export const viewport: Viewport = {
    themeColor: "#14120F",
    viewportFit: "cover",
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            className={`${sora.variable} ${inter.variable} dark h-full antialiased`}
            style={{ colorScheme: "dark" }}
        >
            <body className="min-h-full flex flex-col bg-[#14120F] text-zinc-100 font-body selection:bg-brand/30 selection:text-white">
                <AuthProvider>
                    <LayoutWrapper>{children}</LayoutWrapper>
                    <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "#28241E", border: 0, color: "#FFF4DF", borderRadius: 24, padding: "14px 16px 14px 20px", fontSize: 16, fontFamily: "var(--font-inter)", boxShadow: "0 12px 32px #0008" }, actionButtonStyle: { background: "#FFF4DF", color: "#14120F", height: 44, padding: "0 18px", borderRadius: 999, fontSize: 15, fontWeight: 700 } }} mobileOffset={{ top: "calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 16px)" }} />
                </AuthProvider>
            </body>
        </html>
    );
}
