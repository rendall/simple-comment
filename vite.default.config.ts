import path from "path"
import { defaultClientConditions, defineConfig, loadEnv } from "vite"
import type { Plugin, UserConfig } from "vite"
import sveltePreprocess from "svelte-preprocess"

const independentHome = (homePage: string): Plugin => ({
  name: "simple-comment-independent-home",
  apply: "build",
  config(config) {
    // Adopters can replace the default HTML inputs before this hook runs.
    const options = config.build?.rollupOptions
    const inputs = options?.input
    if (
      !options ||
      !inputs ||
      typeof inputs === "string" ||
      Array.isArray(inputs) ||
      !inputs["simple-comment"] ||
      inputs.index !== homePage
    )
      return

    // Top-level inputs would be merged into both graphs. Icebreakers
    // imports the widget directly and belongs in its graph.
    const { index, ...widget } = inputs
    delete options.input
    return {
      builder: {
        async buildApp(builder) {
          await builder.build(builder.environments.client)
          await builder.build(builder.environments.home)
        },
      },
      environments: {
        client: {
          build: {
            // Watchers rebuild independently and must preserve each other’s files.
            emptyOutDir: config.build?.watch
              ? false
              : config.build?.emptyOutDir,
            rollupOptions: { input: widget },
          },
        },
        home: {
          consumer: "client",
          build: {
            emptyOutDir: false,
            copyPublicDir: false,
            manifest: config.build?.manifest
              ? ".vite/home-manifest.json"
              : false,
            rollupOptions: { input: { index } },
          },
        },
      },
    }
  },
})

export default defineConfig(async ({ mode }): Promise<UserConfig> => {
  const isProduction = mode === "production"
  const { svelte } = await import("@sveltejs/vite-plugin-svelte")
  const env = loadEnv(mode, process.cwd(), "")
  const backendTarget = "http://localhost:9999"
  const viteRoot = path.resolve(__dirname, "src/entry")
  const homePage = path.resolve(viteRoot, "index.html")
  const publicDir = path.resolve(__dirname, "src/static")
  const distDir = path.resolve(__dirname, "dist")
  const sourceCssPath = path.resolve(
    __dirname,
    "src/scss/simple-comment-style.scss"
  )
  const buildCssHref = "/css/simple-comment-style.css"
  const styleHrefPlaceholder = "__SIMPLE_COMMENT_STYLE_HREF__"
  const frontendApiUrl = env.SIMPLE_COMMENT_API_URL
  const frontendApiUrlDefine =
    frontendApiUrl === undefined ? "undefined" : JSON.stringify(frontendApiUrl)
  const toFsPath = (targetPath: string) =>
    `/@fs/${targetPath.replace(/\\/g, "/")}`
  const sourceCssHref = toFsPath(sourceCssPath)

  return {
    root: viteRoot,
    publicDir,
    resolve: {
      conditions: [...defaultClientConditions],
    },
    define: {
      "process.env.SIMPLE_COMMENT_API_URL": frontendApiUrlDefine,
    },
    plugins: [
      svelte({
        emitCss: false,
        preprocess: [
          sveltePreprocess({
            typescript: { tsconfigFile: "tsconfig.frontend.json" },
          }),
        ],
        compilerOptions: { dev: !isProduction },
      }),
      independentHome(homePage),
      {
        name: "simple-comment-dev-html-entries",
        transformIndexHtml(html, ctx) {
          const styleHref = ctx?.server ? sourceCssHref : buildCssHref
          return html.replaceAll(styleHrefPlaceholder, styleHref)
        },
      },
    ],
    build: {
      outDir: distDir,
      emptyOutDir: true,
      sourcemap: true,
      rollupOptions: {
        input: {
          index: homePage,
          icebreakers: path.resolve(viteRoot, "icebreakers/index.html"),
          "simple-comment": path.resolve(__dirname, "src/simple-comment.ts"),
          "simple-comment-icebreakers": path.resolve(
            __dirname,
            "src/simple-comment-icebreakers.ts"
          ),
          "simple-comment-style": path.resolve(
            __dirname,
            "src/scss/simple-comment-style.scss"
          ),
        },
        output: {
          entryFileNames: "js/[name].js",
          assetFileNames: assetInfo => {
            const name = assetInfo.name ?? ""
            if (name.endsWith(".css")) return "css/[name][extname]"
            return "assets/[name][extname]"
          },
        },
      },
    },
    server: {
      host: "0.0.0.0",
      port: 5000,
      proxy: {
        "/.netlify/functions": {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: "0.0.0.0",
      port: 5000,
      proxy: {
        "/.netlify/functions": {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
