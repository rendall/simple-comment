const path = require("node:path")
const functions = require("../webpack.netlify.functions.cjs")

// Same dependencies and optional driver exclusions as the hosted API.
// Keep the browser assets and the private server completely separate.
module.exports = {
  ...functions,
  mode: "production",
  entry: "./standalone/server.ts",
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        loader: "ts-loader",
        options: {
          configFile: path.resolve(__dirname, "tsconfig.json"),
          transpileOnly: true,
        },
      },
    ],
  },
  output: {
    path: path.resolve(__dirname, "build"),
    filename: "server.cjs",
    clean: { keep: /^dist\// },
  },
}
