// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
export function splitModelEffort(value?: string): {model: string; effort: string};
export function defaultModelEffort(choices: string[]): string;
export function modelEfforts(provider: string, value: string, detail?: {effort_list?: string[]}): string[];
export function modelWithEffort(provider: string, value: string, effort?: string, detail?: {effort_list?: string[]}): string;
export function normalizeCliModelEffort(provider: string, value: string): string;
