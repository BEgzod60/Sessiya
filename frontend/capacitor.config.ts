import type { CapacitorConfig } from "@capacitor/cli";

// APK alohida nusxa saqlamaydi: WebView to'g'ridan-to'g'ri deploy qilingan
// saytni yuklaydi. Shu sababli admin panelda qo'shilgan testlar va sayt
// yangilanishlari APK'ni qayta yig'masdan darhol ko'rinadi.
// Lokal sinov uchun: NEXT_PUBLIC_APP_URL=http://192.168.1.10:3000 npm run cap:sync
const PRODUCTION_URL = "https://students-test-frontend.onrender.com";
const appUrl = process.env.NEXT_PUBLIC_APP_URL || PRODUCTION_URL;

const config: CapacitorConfig = {
  appId: "uz.studentstest.app",
  appName: "Students Test",
  webDir: "out",
  server: {
    androidScheme: "https",
    url: appUrl,
    cleartext: appUrl.startsWith("http://"),
  },
};

export default config;
