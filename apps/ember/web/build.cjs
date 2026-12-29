const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const scriptFiles = ["simulation.js", "player-art.js", "render.js", "controls.js", "game.js"];
const scripts = scriptFiles.map((file) => readFileSync(join(__dirname, file), "utf8"));
const template = readFileSync(join(__dirname, "shell.html"), "utf8");
const page = template.replace("<!-- GAME_SCRIPTS -->", () =>
  scripts.join("\n;\n").replace(/<\/script/gi, "<\\/script")
);
mkdirSync(join(__dirname, "..", "dist"), {recursive: true});
writeFileSync(join(__dirname, "..", "dist", "index.html"), page, "utf8");
