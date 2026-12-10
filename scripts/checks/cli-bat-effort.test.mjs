// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

function batch(name) {
  return readFileSync(new URL(`../cli_bat/${name}.bat`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
}

function highMenuRows(script) {
  return [...script.matchAll(/^ECHO +(\d+): .* \(high\)(?: - .*)?$/gm)]
    .map(match => Number(match[1]));
}

test('AiDiy CLI: static OAuth choices have a high suffix, same routes do not', () => {
  for (const [name, expected] of [
    ['_aidiy_codex_cli', [2,3,4,5]],
    ['_pi_cli', [2,3,4,5]],
    ['_hermes_cli', [3,4,5,6]],
  ]) {
    const script = batch(name);
    assert.deepEqual(highMenuRows(script), expected, name);
    const rows = [...script.matchAll(/^if "%MODEL_NUMBER%"=="(\d+)" set "MODEL=(.+)"$/gm)];
    for (const [, number, model] of rows) {
      if (expected.includes(Number(number))) assert.match(model, /^openai_oauth\/gpt-[\w.-]+,high$/);
      else assert.match(model, /^(?:[a-z]+_cli\/)?same$/);
    }
    assert.match(script, /^ *call .*--model "%MODEL(?:_NAME)?%" %\*$/m);
  }
});

test('native Codex: the same exact allowlist applies to selected and previous models', () => {
  const script = batch('_codex_cli');
  assert.deepEqual(highMenuRows(script), [1,2,3,4]);
  const ids = [...script.matchAll(/^if "%MODEL_NUMBER%"=="\d+" set "MODEL=(gpt-[^"]+)"$/gm)].map(m => m[1]);
  assert.deepEqual(script.match(/^for %%M in \(([^)]+)\) do \(/m)[1].split(' '), ids);
  assert.match(script, /set "MODEL=%PREVIOUS_MODEL%"\ncall :MODEL_EFFORT\n/);
  assert.match(script, /:SELECT_MODEL\nset "MODEL="/);
  assert.match(script, /if defined EFFORT_ARGS set "PREVIOUS_MODEL_LABEL=%PREVIOUS_MODEL% \(high\)"/);
  assert.match(script, /:LAUNCH\ncall :MODEL_EFFORT\n/);
  assert.match(script, /set "EFFORT_ARGS=-c model_reasoning_effort=high"/);
  assert.match(script, /^ *call "%CODEX_CMD%" .*--model "%MODEL%" %EFFORT_ARGS% %\*$/m);
});

test('Claude, Copilot and Grok: menu labels match the arguments of numbered options', () => {
  for (const [name, expected, flag] of [
    ['_claude-code', [1,2,3,4], '--effort high'],
    ['_copilot_cli', [1,2,3,4,5,6,7,8], '--reasoning-effort=high'],
    ['_grok_cli', [1,2], '--reasoning-effort high'],
  ]) {
    const script = batch(name);
    assert.deepEqual(highMenuRows(script), expected, name);
    const selected = [...script.matchAll(/^if "%MODEL_NUMBER%"=="(\d+)" \(\n    set "MODEL=[^"]+"\n    set "EFFORT_ARGS=([^"]+)"\n\)$/gm)];
    assert.deepEqual(selected.map(m => [Number(m[1]), m[2]]), expected.map(n => [n, flag]), name);
    assert.match(script, /:SELECT_MODEL\nset "EFFORT_ARGS="/);
    assert.match(script, /^ *call .*--model "%MODEL%" %EFFORT_ARGS% %\*$/m);
    assert.match(script, /\) else \(\n    ECHO [^\n]+\n    call (?![^\n]*(?:%EFFORT_ARGS%|--model))/);
  }
  assert.match(batch('_copilot_cli'), /if "%MODEL_NUMBER%"=="9" set "MODEL=gemini-3.8-flash"/);
});

test('Antigravity uses its high model ID; the Ollama launchers do not assume high support', () => {
  const script = batch('_antigravity_cli');
  assert.deepEqual(highMenuRows(script), [1]);
  assert.match(script, /^if "%MODEL_NUMBER%"=="1" set "MODEL=gemini-3.8-flash-high"$/m);
  assert.match(script, /^ *call "%AGY_RUN%" %AGY_ARGS% --model "%MODEL%" %\*$/m);
  for (const name of ['_opencode_cli', '_claude-ollama-dv4', '_claude-ollama-k2.6']) {
    assert.doesNotMatch(batch(name), /\(high\)|--(?:reasoning-effort|effort|variant)\b/);
  }
});
