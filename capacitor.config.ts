import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.humsafar.app",
  appName: "HumSafar",
  webDir: "dist",
  android: {
    allowMixedContent: true,
    backgroundColor: "#f2f2f7",
  },
};

export default config;
