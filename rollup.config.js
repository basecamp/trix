import json from "@rollup/plugin-json"
import includePaths from "rollup-plugin-includepaths"
import commonjs from "@rollup/plugin-commonjs"
import { babel } from "@rollup/plugin-babel"
import nodeResolve from "@rollup/plugin-node-resolve"
import { terser } from "rollup-plugin-terser"

import packageJson from "./package.json" with { type: "json" }

const { version } = packageJson

const year = new Date().getFullYear()
const banner = `/*\nTrix ${version}\nCopyright © ${year} 37signals, LLC\n */`

// Rollup 5 hook filters never match virtual modules, so @rollup/plugin-babel's
// filtered hooks can't provide its helpers module and Rollup leaves it as an
// unresolved external import. The handlers check the id themselves, so use them
// without their filters.
// https://github.com/rollup/rollup/pull/6736
const babelPlugin = babel({ babelHelpers: "bundled" })
babelPlugin.resolveId = babelPlugin.resolveId.handler
babelPlugin.load = babelPlugin.load.handler

const plugins = [
  json(),
  includePaths({
    paths: [ "src" ],
    extensions: [ ".js" ]
  }),
  nodeResolve({ extensions: [ ".js" ] }),
  commonjs({
    extensions: [ ".js" ]
  }),
  babelPlugin,
]

const defaultConfig = {
  context: "window",
  treeshake: false,
  plugins: plugins,
  watch: {
    include: "src/**"
  }
}

const terserConfig = terser({
  mangle: true,
  compress: true,
  format: {
    comments: function (node, comment) {
      const text = comment.value
      const type = comment.type
      if (type == "comment2") {
        // multiline comment
        return /@license|Copyright/.test(text)
      }
    },
  },
})

const compressedConfig = Object.assign({}, defaultConfig, { plugins: plugins.concat(terserConfig) })

export default [
  {
    input: "src/trix/trix.js",
    output: [
      {
        name: "Trix",
        file: "dist/trix.umd.js",
        format: "umd",
        banner
      },
      {
        file: "dist/trix.esm.js",
        format: "es",
        banner
      },
      {
        name: "Trix",
        file: "action_text-trix/app/assets/javascripts/trix.js",
        format: "umd",
        banner
      },
    ],
    ...defaultConfig,
  },
  {
    input: "src/trix/trix.js",
    output: [
      {
        name: "Trix",
        file: "dist/trix.umd.min.js",
        format: "umd",
        banner,
        sourcemap: true
      },
      {
        file: "dist/trix.esm.min.js",
        format: "es",
        banner,
        sourcemap: true
      }
    ],
    ...compressedConfig,
  },
  {
    input: "src/test/test.js",
    output: {
      name: "TrixTests",
      file: "dist/test.js",
      format: "es",
      sourcemap: true,
      banner
    },
    ...defaultConfig,
  },
  {
    input: "src/inspector/inspector.js",
    output: {
      name: "TrixInspector",
      file: "dist/inspector.js",
      format: "es",
      sourcemap: true,
      banner
    },
    ...defaultConfig,
  }
]
