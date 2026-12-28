import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import js from "@eslint/js";

export default defineConfig([
    globalIgnores(["**/.*/", "**/*.mjs", "dist/**/*.js", "**/vendor/**/*.js", "action_text-trix/**/*.js"]),
    {
        extends: [js.configs.recommended],

        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node,
                after: "writable",
                getComposition: "writable",
                getDocument: "writable",
                getEditor: "writable",
                getEditorController: "writable",
                getEditorElement: "writable",
                getSelectionManager: "writable",
                getToolbarElement: "writable",
                QUnit: "writable",
                rangy: "writable",
                Trix: "writable",
            },
        },

        linterOptions: {
            reportUnusedDisableDirectives: "off",
        },

        rules: {
            "array-bracket-spacing": ["error", "always"],
            "block-spacing": ["error", "always"],
            camelcase: ["error"],
            "comma-spacing": ["error"],
            curly: ["error", "multi-line"],
            "dot-notation": ["error"],
            "eol-last": ["error"],
            "getter-return": ["error"],

            "id-length": ["error", {
                properties: "never",
                exceptions: ["_", "i", "j", "n"],
            }],

            "keyword-spacing": ["error"],
            "no-extra-parens": ["error"],

            "no-multi-spaces": ["error", {
                exceptions: {
                    VariableDeclarator: true,
                },
            }],

            "no-multiple-empty-lines": ["error", {
                max: 2,
            }],

            "no-restricted-globals": ["error", "event"],
            "no-trailing-spaces": ["error"],

            "no-unused-vars": ["error", {
                vars: "all",
                args: "none",
                caughtErrors: "none",
            }],

            "no-useless-assignment": "off",
            "no-var": ["error"],
            "object-curly-spacing": ["error", "always"],
            "prefer-const": ["error"],
            quotes: ["error", "double"],
            semi: ["error", "never"],

            "sort-imports": ["error", {
                ignoreDeclarationSort: true,
            }],
        },
    },
]);
