import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "uz.studentstest.app",
  appName: "Students Test",
  webDir: "out",
  server: {
    androidScheme: "https",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    cleartext: true,
  },
};

export default config;
