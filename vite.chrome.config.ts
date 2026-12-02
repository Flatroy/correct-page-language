import { crx } from "@crxjs/vite-plugin"
import { defineConfig, mergeConfig } from "vite"
import zipPack from "vite-plugin-zip-pack"
import manifest from "./manifest.config"
import packageJson from "./package.json" with { type: "json" }
import baseConfig from "./vite.config"

const isDevelopment = process.env.NODE_ENV === "development"
const outputDirectory = "dist/chrome"
const zipFileName = `chrome-${packageJson.version}.zip`

export default mergeConfig(
  baseConfig,
  defineConfig({
    build: {
      outDir: outputDirectory,
      sourcemap: isDevelopment ? "inline" : false,
    },
    plugins: [
      crx({
        manifest,
        browser: "chrome",
        contentScripts: { injectCss: true },
      }),
      ...(isDevelopment
        ? []
        : [
            zipPack({
              inDir: outputDirectory,
              outDir: "dist",
              outFileName: zipFileName,
              filter: (_, filePath, isDirectory) =>
                !(isDirectory && filePath.includes(".vite")),
            }),
          ]),
    ],
  }),
)
