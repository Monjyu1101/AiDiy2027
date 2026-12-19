// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

function batch(name) {
  return readFileSync(new URL(`../cli_bat/${name}.bat`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
}

function highMenuRows(script) {
  return [...script.matchAll(/^ECHO +(\d+): .*\(high\)(?: - .*)?$/gm)]
    .map(match => Number(match[1]));
}

test('AiDiy CLI: static OAuth choices have a high suffix, same routes do not', () => {
  for (const [name, expected] of [
    ['_aidiy_codex_cli', [1,2,3,4]],
    ['_pi_cli', [1,2,3,4]],
    ['_hermes_cli', [1,2,3,4]],
  ]) {
    const script = batch(name);
    assert.deepEqual(highMenuRows(script), expected, name);
    const rows = [...script.matchAll(/^if "%MODEL_NUMBER%"=="(\d+)" set "MODEL=(.+)"$/gm)];
    for (const [, number, model] of rows) {
      if (expected.includes(Number(number))) assert.match(model, /^openai_oauth\/gpt-[\w.-]+,high$/);
      else assert.match(model, /^(?:(?:[a-z]+_cli|same)\/)?same$/);
    }
    assert.match(script, /^ *call .*--model "%MODEL(?:_NAME)?%" %\*$/m);
  }
});

test('AiDiy Codex, Hermes and Pi use the same seven models and keep Enter on option 2 (Sol high)', () => {
  const models = ['openai_oauth/gpt-6.3-astra', 'openai_oauth/gpt-6.2-sol',
    'openai_oauth/gpt-6.1-terra', 'openai_oauth/gpt-6-luna', 'codex_cli/same', 'copilot_cli/same'];
  for (const [file, previous] of [['_aidiy_codex_cli', 'same'], ['_hermes_cli', 'same/same'], ['_pi_cli', 'same']]) {
    const script = batch(file);
    assert.deepEqual([...script.matchAll(/^ECHO +(\d+): (.*)$/gm)].map(m => [Number(m[1]), m[2]]),
      [...models.map((model, i) => [i + 1, model + (i < 4 ? ' (high)' : '')]), [7, 'same'], [0, 'Exit']]);
    assert.deepEqual([...script.matchAll(/^if "%MODEL_NUMBER%"=="(\d+)" set "MODEL=(.+)"$/gm)].map(m => [Number(m[1]), m[2]]),
      [...models.map((model, i) => [i + 1, model + (i < 4 ? ',high' : '')]), [7, previous]]);
    assert.match(script, /if not defined MODEL_NUMBER set "MODEL_NUMBER=2"/);
    if (file === '_aidiy_codex_cli') {
      assert.match(script, /if "%MODEL%"=="same" \(\n *ECHO [^\n]+\n *call "%CODEX_CMD%" (?![^\n]*--model)[^\n]+\n\) else \(/);
    }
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
    ['_copilot_cli', [1,2,3,4,5,6,7,8,9,10,11], '--reasoning-effort=high'],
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
  const copilot = batch('_copilot_cli');
  for (const [index, model] of ['gemini-4-carbon', 'gemini-4-neon', 'gemini-helium'].entries()) {
    assert.ok(copilot.includes(`ECHO   ${index + 9}: ${model} (high)\n`));
    assert.ok(copilot.includes(`if "%MODEL_NUMBER%"=="${index + 9}" (\n    set "MODEL=${model}"\n    set "EFFORT_ARGS=--reasoning-effort=high"\n)`));
  }
  assert.doesNotMatch(copilot, /gemini[- ]3\.8[- ]flash/i);
});

test('menus show the exact model value passed to --model', () => {
  for (const name of ['_copilot_cli', '_claude-code', '_codex_cli', '_grok_cli', '_antigravity_cli']) {
    const script = batch(name);
    const values = [...script.matchAll(/^if "%MODEL_NUMBER%"=="(\d+)" (?:\(\n    )?set "MODEL=([^"%]+)"/gm)].map(m => [m[1], m[2]]);
    const labels = [...script.matchAll(/^ECHO +(\d+): (\S+)(?: .*)?$/gm)].map(m => [m[1], m[2]])
      .filter(([, label]) => !['Exit', 'same'].includes(label));
    assert.ok(values.length, name);
    assert.deepEqual(labels, values, name);
  }
  const opencode = batch('_opencode_cli');
  assert.ok(opencode.includes(`ECHO   1: ${opencode.match(/^call .*--model (\S+)/m)[1]} - default\n`));
});

test('Antigravity has same and three native Gemini High IDs; Ollama launchers do not assume high support', () => {
  const script = batch('_antigravity_cli');
  assert.deepEqual(highMenuRows(script), []);
  assert.match(script, /^ECHO   1: same$/m);
  assert.match(script, /^if not defined MODEL_NUMBER goto LAUNCH\nif "%MODEL_NUMBER%"=="1" goto LAUNCH$/m);
  const expectedIds = ['gemini-4-carbon', 'gemini-4-neon', 'gemini-helium'];
  for (const [index, model] of expectedIds.entries()) {
    assert.ok(script.includes(`ECHO   ${index + 2}: ${model}-high\n`));
    assert.ok(script.includes(`if "%MODEL_NUMBER%"=="${index + 2}" set "MODEL=${model}-high"\n`));
  }
  assert.doesNotMatch(script, /gemini[- ]3\.8[- ]flash/i);
  assert.match(script, /^ *call "%AGY_RUN%" %AGY_ARGS% %\*$/m);
  assert.match(script, /^ *call "%AGY_RUN%" %AGY_ARGS% --model "%MODEL%" %\*$/m);
  for (const name of ['_opencode_cli', '_claude-ollama-dv4', '_claude-ollama-k2.6']) {
    assert.doesNotMatch(batch(name), /\(high\)|--(?:reasoning-effort|effort|variant)\b/);
  }
});
