// AiDiy の送信保護。Pi と同じルールファイルとマーカーを使用する。
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ContentGenerator } from '../core/contentGenerator.js';
import { aidiyGeminiRoot, aidiyGeminiThinking } from './routes.js';
type Rules = {
  readProtectedStrings(cwd: string): Map<string, string>;
  rejectProtectedInput(cwd: string, ...texts: string[]): void;
};
const protectedMarker = (label: string) =>
  `*****${label}は保護されています*****`;
async function sharedRules(): Promise<Rules | undefined> {
  const root = aidiyGeminiRoot();
  if (!root) return undefined;
  const moduleUrl = pathToFileURL(
    join(root, 'scripts', 'aidiy-protected-strings.mjs'),
  ).href;
  return import(moduleUrl);
}
export async function rejectAiDiyGeminiInput(
  cwd: string,
  text: string,
): Promise<void> {
  (await sharedRules())?.rejectProtectedInput(cwd, text);
}
const methods = new Set([
  'generateContent',
  'generateContentStream',
  'countTokens',
  'embedContent',
]);
export async function wrapAiDiyGeminiGenerator(
  generator: ContentGenerator,
  cwd: () => string,
): Promise<ContentGenerator> {
  const rules = await sharedRules();
  if (!rules) return generator;
  return new Proxy(generator, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key, target);
      if (typeof value !== 'function') return value;
      if (typeof key !== 'string' || !methods.has(key))
        return value.bind(target);
      return (request: unknown, ...args: unknown[]) =>
        Reflect.apply(value, target, [
          protectAiDiyPayload(
            key === 'generateContent' || key === 'generateContentStream' ? aidiyGeminiThinking(request) : request,
            rules.readProtectedStrings(cwd()),
          ),
          ...args,
        ]);
    },
  });
}
export function redactAiDiyText(
  text: string,
  values: Map<string, string>,
): string {
  const matches: [start: number, end: number, length: number, label: string][] =
    [];
  for (const [value, label] of values) {
    if (!value) continue;
    let first = text.indexOf(value);
    if (first < 0) continue;
    let end = first + value.length;
    for (
      let at = text.indexOf(value, first + 1);
      at >= 0;
      at = text.indexOf(value, at + 1)
    ) {
      if (at >= end) {
        matches.push([first, end, value.length, label]);
        first = at;
      }
      end = at + value.length;
    }
    matches.push([first, end, value.length, label]);
  }
  matches.sort((a, b) => a[0] - b[0] || b[2] - a[2]);
  const first = matches[0];
  if (!first) return text;
  let [start, end, , label] = first;
  let cursor = 0;
  const chunks: string[] = [];
  for (let i = 1; i < matches.length; i++) {
    const [nextStart, nextEnd, , nextLabel] = matches[i]!;
    if (nextStart < end) end = Math.max(end, nextEnd);
    else {
      chunks.push(text.slice(cursor, start), protectedMarker(label));
      cursor = end;
      [start, end, label] = [nextStart, nextEnd, nextLabel];
    }
  }
  chunks.push(
    text.slice(cursor, start),
    protectedMarker(label),
    text.slice(end),
  );
  const result = chunks.join('');
  for (const value of values.keys()) {
    if (value && result.includes(value))
      throw new Error(
        '保護ラベルによる置換後に保護値が残るため、要求を送信していません。',
      );
  }
  return result;
}

const opaque = new Set([
  'type',
  'role',
  'id',
  'name',
  'model',
  'provider',
  'call_id',
  'tool_call_id',
  'tool_use_id',
  'toolUseId',
  'mimeType',
  'mime_type',
  'image_url',
  'audio_url',
  'input_audio',
  'inlineData',
  'inline_data',
  'fileData',
  'encrypted_content',
  'encrypted_function_args',
  'signature',
  'thoughtSignature',
  'thinkingSignature',
]);
export function protectAiDiyPayload<T>(
  payload: T,
  values: Map<string, string>,
): T {
  if (!values.size) return payload;
  function redactJson(value: unknown): unknown {
    if (typeof value === 'string') return redactAiDiyText(value, values);
    if (Array.isArray(value)) return value.map(redactJson);
    if (
      !value ||
      typeof value !== 'object' ||
      Object.getPrototypeOf(value) !== Object.prototype
    )
      return value;
    const entries = Object.entries(value).map(
      ([key, item]) =>
        [redactAiDiyText(key, values), redactJson(item)] as const,
    );
    if (new Set(entries.map(([key]) => key)).size !== entries.length) {
      throw new Error(
        '置換後の JSON に同じ項目名ができるため、要求を送信していません。',
      );
    }
    return Object.fromEntries(entries);
  }
  function redactJsonText(text: string): string {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return redactAiDiyText(text, values);
    }
    if (
      typeof parsed === 'string' ||
      (parsed !== null && typeof parsed === 'object')
    ) {
      const original = JSON.stringify(parsed);
      const masked = JSON.stringify(redactJson(parsed));
      return masked === original ? text : masked;
    }
    return redactAiDiyText(text, values);
  }
  function redact(value: unknown, scope = ''): unknown {
    if (typeof value === 'string') return redactAiDiyText(value, values);
    if (Array.isArray(value)) return value.map((item) => redact(item, scope));
    if (
      !value ||
      typeof value !== 'object' ||
      Object.getPrototypeOf(value) !== Object.prototype
    )
      return value;
    const container = value as Record<string, unknown>;
    const toolResult =
      scope === 'toolResult' ||
      container['role'] === 'tool' ||
      container['role'] === 'toolResult' ||
      container['type'] === 'tool_result' ||
      container['type'] === 'function_call_output' ||
      container['type'] === 'custom_tool_call_output';
    return Object.fromEntries(
      Object.entries(container).map(([key, item]) => [
        key,
        opaque.has(key) ||
        (key === 'data' &&
          ('mimeType' in value ||
            'mime_type' in value ||
            container['type'] === 'base64'))
          ? item
          : key === 'arguments' ||
              key === 'args' ||
              (key === 'input' &&
                (container['type'] === 'tool_use' || scope === 'toolUse')) ||
              (key === 'json' && toolResult)
            ? typeof item === 'string'
              ? redactJsonText(item)
              : redactJson(item)
            : typeof item === 'string' &&
                toolResult &&
                (key === 'content' || key === 'text' || key === 'output')
              ? redactJsonText(item)
              : key === 'response' &&
                  scope === 'functionResponse' &&
                  item &&
                  typeof item === 'object'
                ? Object.fromEntries(
                    Object.entries(item).map(([name, result]) => [
                      name,
                      typeof result === 'string'
                        ? redactJsonText(result)
                        : redactJson(result),
                    ]),
                  )
                : redact(
                    item,
                    key === 'content' || key === 'output'
                      ? toolResult
                        ? 'toolResult'
                        : key
                      : key,
                  ),
      ]),
    );
  }
  return redact(payload) as T;
}
