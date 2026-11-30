// AiDiy のプロジェクト別保護設定。Node のサーバー・CLI だけで読み込む。
import { createHash } from "node:crypto";
import { closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const blocked = "AiDiy の保護設定を読み込めません。要求は送信していません。";
const limit = 2 * 1024 * 1024;
function missing(err) {
	return err?.code === "ENOENT";
}

export const protectedMarker = label => `*****${label}は保護されています*****`;

export function readProtectedStrings(cwd, home = homedir()) {
	try {
		let key = realpathSync.native(cwd);
		if (!statSync(key).isDirectory()) throw new Error();
		if (process.platform === "win32") {
			key = key.replaceAll("\\", "/").replace(/^\/\/\?\/UNC\//, "//").replace(/^\/\/\?\//, "");
			key = Array.from(key, char => char.toLowerCase()).join("");
		}
		const folder = join(home, ".aidiy", "security");
		const file = join(folder, createHash("sha256").update(key, "utf8").digest("hex") + ".json");
		try {
			if (lstatSync(folder).isSymbolicLink()) throw new Error();
			const meta = lstatSync(file);
			if (meta.isSymbolicLink()) throw new Error();
			if (!meta.isFile() || meta.size > limit) return new Map();
		} catch (err) {
			if (missing(err)) return new Map();
			throw err;
		}
		let fd;
		try {
			fd = openSync(file, "r");
		} catch (err) {
			if (missing(err)) return new Map();
			throw err;
		}
		let raw;
		try {
			const meta = fstatSync(fd);
			if (!meta.isFile() || meta.size > limit) return new Map();
			raw = Buffer.alloc(meta.size + 1);
			let size = 0;
			while (size < raw.length) {
				const bytes = readSync(fd, raw, size, raw.length - size, null);
				if (!bytes) break;
				size += bytes;
			}
			if (size !== meta.size) return new Map();
			raw = raw.subarray(0, size);
		} finally {
			closeSync(fd);
		}
		let rows;
		try {
			const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
			if (data.形式 !== 1 || typeof data.更新版 !== "string" || !Array.isArray(data.文字列) || data.文字列.length > 128) return new Map();
			const ids = new Set();
			rows = data.文字列;
			for (const row of rows) {
				if (!row || typeof row.id !== "string" || ids.has(row.id) || typeof row.値 !== "string" ||
					(Object.hasOwn(row, "無効") && typeof row.無効 !== "boolean") ||
					!row.値.trim() || [...row.値].length > 2048 || /[\u0000\uD800-\uDFFF]/u.test(row.値)) return new Map();
				ids.add(row.id);
			}
		} catch {
			return new Map();
		}
		for (const row of rows) {
			if (typeof row.ラベル !== "string" || !row.ラベル.trim() || [...row.ラベル].length > 120 ||
				/[\u0000\uD800-\uDFFF]/u.test(row.ラベル) ||
				rows.some(other => protectedMarker(row.ラベル).includes(other.値))) throw new Error(blocked);
		}
		return new Map(rows.filter(row => !row.無効).map(row => [row.値, row.ラベル]));
	} catch {
		throw new Error(blocked);
	}
}

export function protectedInputWarning(cwd, ...texts) {
	const candidates = texts.filter(text => typeof text === "string" && text.length);
	if (candidates.length === 0) return undefined;
	for (const [value, label] of readProtectedStrings(cwd)) {
		if (candidates.some(text => text.includes(value))) {
			return `${label}の保護文字列が含まれています。AIへの送信は出来ません。`;
		}
	}
	return undefined;
}

export function rejectProtectedInput(cwd, ...texts) {
	const message = protectedInputWarning(cwd, ...texts);
	if (message) throw new Error(message);
}
