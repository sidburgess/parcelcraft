const firebaseRulesModule = require("@firebase/eslint-plugin-security-rules");
const firebaseRulesPlugin = firebaseRulesModule.default || firebaseRulesModule;

module.exports = [
  {
    ignores: [
      "dist/**/*",
      "node_modules/**/*",
      "src-tauri/**/*",
      "app-src/**/*",
      "scripts/**/*",
      "web-cloud/**/*",
      "server.js",
      "eslint.config.js"
    ]
  },
  firebaseRulesPlugin.configs["flat/recommended"]
];
