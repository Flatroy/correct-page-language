import type { ManifestV3Export } from "@crxjs/vite-plugin"
import packageJson from "./package.json" with { type: "json" }

export default {
  manifest_version: 3,
  name: "__MSG_extensionName__",
  description: "__MSG_extensionDescription__",
  default_locale: "en",
  version: packageJson.version,
  action: {
    default_title: "__MSG_extensionName__",
    default_popup: "src/ui/action-popup/index.html",
    default_icon: {
      16: "src/assets/icon-16.png",
      32: "src/assets/icon-32.png",
      48: "src/assets/icon-48.png",
      128: "src/assets/icon-128.png",
    },
  },
  options_page: "src/ui/options-page/index.html",
  content_scripts: [
    {
      all_frames: false,
      js: ["src/content-script/index.ts"],
      matches: ["http://*/*", "https://*/*"],
      run_at: "document_start",
    },
  ],
  permissions: ["storage", "activeTab"],
  icons: {
    16: "src/assets/icon-16.png",
    32: "src/assets/icon-32.png",
    48: "src/assets/icon-48.png",
    128: "src/assets/icon-128.png",
  },
} as ManifestV3Export
