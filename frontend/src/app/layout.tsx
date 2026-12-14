import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Navbar } from "@/components/Navbar";
import PromoCountdown from "@/components/PromoCountdown";
import { PwaRegister } from "@/components/PwaRegister";
import { PushSubscriber } from "@/components/PushSubscriber";

export const metadata: Metadata = {
  title: "Students Test — Onlayn test platformasi",
  description:
    "O'quvchilar va talabalar uchun zamonaviy onlayn test va bilimlarni tekshirish platformasi.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Students Test",
  },
};

export const viewport: Viewport = {
  themeColor: "#7C3AED",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var s=localStorage.getItem('st_theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans min-h-screen flex flex-col">
        <AppProvider>
          <PromoCountdown />
          <Navbar />
          <main className="flex-1">{children}</main>
          <PwaRegister />
          <PushSubscriber />
        </AppProvider>
      </body>
    </html>
  );
}
