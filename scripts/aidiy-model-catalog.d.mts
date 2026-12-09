// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

interface ModelCapabilityFields {
  effort_list?: string[];
  max_tokens?: number;
}

export function withModelEfforts<T extends { id: string } & ModelCapabilityFields>(
  provider: string,
  items: T[],
  directory: string,
): Array<Omit<T, keyof ModelCapabilityFields> & ModelCapabilityFields>;
