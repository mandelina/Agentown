// Build the local HTTP host for Playwright without opening a desktop window.
// The overlay only changes the launch block. The working tree stays intact.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

process.chdir(path.join(__dirname, ".."));
fs.mkdirSync("build", { recursive: true });
const main = fs.readFileSync("main.go", "utf8");
const launch = /if runtime\.GOOS == "linux" \{\s*fmt\.Println\(url\)\s*\}\s*if runtime\.GOOS == "darwin" \{/;
if (!launch.test(main)) throw Error("Update the QA overlay for the new desktop launcher");
const host = main.replace(launch, 'if true { fmt.Println(url) } else if runtime.GOOS == "darwin" {');
fs.writeFileSync("build/qa-main.txt", host);
fs.writeFileSync("build/overlay.json", JSON.stringify({ Replace: { "main.go": "build/qa-main.txt" } }));
const build = (...args) => execFileSync("go", ["build", ...args], { stdio: "inherit" });
build("-overlay=build/overlay.json", "-o", "build/qa.exe", ".");
if (process.platform === "win32") build("-o", "build/orca-fixture.exe", "./qa/testdata/orca_fixture.go");
