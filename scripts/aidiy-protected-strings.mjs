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
			if (!meta.isFile() || meta.size > limit) return [];
		} catch (err) {
			if (missing(err)) return [];
			throw err;
		}
		let fd;
		try {
			fd = openSync(file, "r");
		} catch (err) {
			if (missing(err)) return [];
			throw err;
		}
		let raw;
		try {
			const meta = fstatSync(fd);
			if (!meta.isFile() || meta.size > limit) return [];
			raw = Buffer.alloc(meta.size + 1);
			let size = 0;
			while (size < raw.length) {
				const bytes = readSync(fd, raw, size, raw.length - size, null);
				if (!bytes) break;
				size += bytes;
			}
			if (size !== meta.size) return [];
			raw = raw.subarray(0, size);
		} finally {
			closeSync(fd);
		}
		try {
			const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
			if (data.形式 !== 1 || typeof data.更新版 !== "string" || !Array.isArray(data.文字列) || data.文字列.length > 128) return [];
			const ids = new Set();
			return data.文字列.flatMap(row => {
				if (!row || typeof row.id !== "string" || ids.has(row.id) || typeof row.値 !== "string" ||
					(Object.hasOwn(row, "無効") && typeof row.無効 !== "boolean") ||
					!row.値.trim() || [...row.値].length > 2048 || /[\u0000\uD800-\uDFFF]/u.test(row.値)) throw new Error();
				ids.add(row.id);
				return row.無効 === true ? [] : [row.値];
			});
		} catch {
			return [];
		}
	} catch {
		throw new Error(blocked);
	}
}

export const protectedInputMessage = "保護文字列が含まれています。該当箇所を削除してから送信してください。";

export function containsProtectedInput(cwd, ...texts) {
	const textsToCheck = texts.filter(text => typeof text === "string" && text.length);
	return textsToCheck.length > 0 && readProtectedStrings(cwd).some(value => textsToCheck.some(text => text.includes(value)));
}

export function rejectProtectedInput(cwd, ...texts) {
	if (containsProtectedInput(cwd, ...texts)) throw new Error(protectedInputMessage);
}
