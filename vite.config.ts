import path from "path"
import { defaultClientConditions, defineConfig, loadEnv } from "vite"
import sveltePreprocess from "svelte-preprocess"

export default defineConfig(async ({ mode }) => {
  const isProduction = mode === "production"
  const stagedSetup = process.env.SC_SETUP_BUILD_READY !== undefined
  const { svelte } = await import("@sveltejs/vite-plugin-svelte")
  const env = loadEnv(mode, process.cwd(), "")
  const backendTarget = "http://localhost:9999"
  const viteRoot = path.resolve(__dirname, "src/entry")
  const publicDir = path.resolve(__dirname, "src/static")
  const distDir = path.resolve(__dirname, "dist")
  const sourceCssPath = path.resolve(
    __dirname,
    "src/scss/simple-comment-style.scss"
  )
  const buildCssHref = "/css/simple-comment-style.css"
  const styleHrefPlaceholder = "__SIMPLE_COMMENT_STYLE_HREF__"
  const frontendApiUrl =
    env.VITE_SIMPLE_COMMENT_API_URL ?? env.SIMPLE_COMMENT_API_URL
  const frontendApiUrlDefine =
    frontendApiUrl === undefined ? "undefined" : JSON.stringify(frontendApiUrl)
  const toFsPath = (targetPath: string) =>
    `/@fs/${targetPath.replace(/\\/g, "/")}`
  const sourceCssHref = toFsPath(sourceCssPath)

  return {
    root: viteRoot,
    publicDir,
    resolve: {
      conditions: defaultClientConditions,
    },
    define: {
      "process.env.SIMPLE_COMMENT_API_URL": frontendApiUrlDefine,
      "process.env.SITE_NAME":
        JSON.stringify(process.env.SITE_NAME) ?? "undefined",
      "process.env.SC_SETUP_BUILD_READY":
        JSON.stringify(process.env.SC_SETUP_BUILD_READY) ?? "undefined",
    },
    plugins: [
      {
        name: "simple-comment-onboarding-entry",
        transformIndexHtml: {
          order: "pre",
          handler: (html, context) =>
            stagedSetup &&
            context.filename === path.resolve(viteRoot, "index.html")
              ? html
                  .replace('src="/index.ts"', 'src="/onboarding.ts"')
                  .replace(
                    '<script type="module" src="/demo-layout.ts"></script>',
                    ""
                  )
                  .replace(
                    '<section class="showcase-demo">',
                    '<section class="showcase-demo" hidden>'
                  )
              : html,
        },
      },
      svelte({
        emitCss: false,
        preprocess: [
          sveltePreprocess({
            typescript: { tsconfigFile: "tsconfig.frontend.json" },
          }),
        ],
        compilerOptions: { dev: !isProduction },
      }),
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
          index: path.resolve(viteRoot, "index.html"),
          ...(stagedSetup && {
            demo: path.resolve(viteRoot, "index.ts"),
            "demo-layout": path.resolve(viteRoot, "demo-layout.ts"),
            "setup-screen": path.resolve(viteRoot, "setup-screen.ts"),
          }),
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
