const path = require("path")
const fs = require("fs")
const webpack = require("webpack")

const mode = process.env.NODE_ENV ?? "production"

const buildReady = process.env.SC_SETUP_BUILD_READY
const guardPath = JSON.stringify(
  path.resolve(__dirname, "src/lib/setup-function-guard.ts")
)

const entry = Object.fromEntries(
  fs
    .readdirSync("./src/functions")
    .filter(filename => filename.endsWith(".ts"))
    .map(filename => {
      const name = filename.slice(0, -3)
      const implementation = "./src/functions/" + filename
      if (buildReady === undefined || name === "setup-status") {
        return [name, implementation]
      }

      // Keep the existing handler in the same bundle and evaluate it only when ready.
      const handlerPath = JSON.stringify(
        path.resolve(__dirname, implementation)
      )
      const source = `import { guardSetup } from ${guardPath}
export const handler = guardSetup(() => import(/* webpackMode: "eager" */ ${handlerPath}))`
      return [name, "data:text/javascript," + encodeURIComponent(source)]
    })
)

const config = {
  mode,
  entry,
  performance: {
    hints: false,
  },
  resolve: {
    extensions: [".ts", ".js"],
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        loader: "ts-loader",
        exclude: /node_modules/,
        options: { configFile: "tsconfig.netlify.functions.json" },
      },
    ],
  },
  target: "node",
  output: {
    path: path.resolve(__dirname, "functions"),
    filename: "[name].cjs",
    libraryTarget: "commonjs",
  },
  optimization: {
    nodeEnv: "production",
  },
  bail: true,
  devtool: false,
  stats: {
    colors: true,
  },
  plugins: [
    new webpack.DefinePlugin({
      "process.env.SC_SETUP_BUILD_READY": JSON.stringify(buildReady),
    }),
    new webpack.IgnorePlugin({
      checkResource(resource, context) {
        const ignores = [
          // Notifications use plain text; Resend's React renderer is optional.
          ["@react-email/render", "resend/dist"],
          ["@mongodb-js/zstd", "mongodb/lib"],
          ["@aws-sdk/credential-providers", "mongodb/lib"],
          ["aws-crt", "@aws-sdk/util-user-agent-node/dist-es"],
          ["gcp-metadata", "mongodb-client-encryption/lib/providers"],
          ["kerberos", "mongodb/lib"],
          ["mongodb-client-encryption", "mongodb/lib"],
          ["snappy", "mongodb/lib"],
        ]
        const normalizedContext = (context ?? "").replace(/\\/g, "/")

        return ignores.some(
          ([i, c]) => resource === i && normalizedContext.endsWith(c)
        )
      },
    }),
  ],
}

module.exports = config
