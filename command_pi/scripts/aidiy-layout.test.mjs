import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(resolve(root, name), "utf8");

test("AiDiy launch/setup inputs remain available", () => {
	for (const name of ["_setup.py", "_cleanup.py", "aidiy/aidiy_pi.ts", "aidiy/aidiy-providers.ts", "aidiy/aidiy-mode.ts", "aidiy/aidiy-oauth.ts", "aidiy/aidiy-cli.ts", "aidiy/aidiy-cli.py", "packages/coding-agent/src/cli.ts", "packages/coding-agent/src/experimental/source-resolver.ts", "packages/ai/scripts/hydrate-model-catalog.ts"]) {
		assert.ok(existsSync(resolve(root, name)), name);
	}
});

test("upstream developer auto-loads and Git hook installation are not bundled", () => {
	for (const name of [".pi", ".husky", "scripts/git-hooks.mjs", "CONTRIBUTING.md", "pi-test.sh", "pi-test.ps1", "pi-test.bat"]) {
		assert.equal(existsSync(resolve(root, name)), false, name);
	}
	const pkg = JSON.parse(read("package.json"));
	const lock = JSON.parse(read("package-lock.json"));
	assert.equal(pkg.scripts.prepare, undefined);
	assert.doesNotMatch(pkg.scripts.build, /git-hooks|husky/);
	assert.equal(pkg.devDependencies.husky, undefined);
	assert.equal(lock.packages[""].devDependencies.husky, undefined);
	assert.equal(lock.packages["node_modules/husky"], undefined);
	assert.deepEqual(pkg.workspaces, lock.packages[""].workspaces);
	assert.ok(pkg.scripts["hydrate:model-data"]);
});

const versionedDocs = ["README.md", "再移植の進め方.md", "再移植パッチ例/README.md"];

test("the upgrade guide matches the bundled Pi version and the patch index lists all samples", () => {
	const { version } = JSON.parse(read("packages/coding-agent/package.json"));
	const index = read("再移植パッチ例/README.md");
	for (const name of versionedDocs) {
		assert.ok(read(name).includes(version + " (2026.12.31) + AiDiy"), name);
	}
	for (const file of readdirSync(resolve(root, "再移植パッチ例"))) {
		if (file.endsWith(".patch")) assert.ok(index.includes("](" + file + ")"), file);
	}
});

test("AiDiy entry documents retain valid local links and the MIT attribution", () => {
	for (const name of [...versionedDocs, "AGENTS.md", "SECURITY.md"]) {
		const text = read(name);
		assert.match(text, /AiDiy/);
		for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
			if (/^https?:/.test(link)) continue;
			assert.ok(existsSync(resolve(root, dirname(name), link.split("#")[0])), `${name}: ${link}`);
		}
	}
	assert.match(read("LICENSE"), /MIT License/);
	assert.match(read("LICENSE"), /Copyright \(c\) 2025 Mario Zechner/);
	assert.match(read("LICENSE"), /Copyright \(c\) 2026 Earendil Inc\./);
	assert.doesNotMatch(read("_setup.py"), /pi-test\.(?:sh|ps1|bat)/);
});
