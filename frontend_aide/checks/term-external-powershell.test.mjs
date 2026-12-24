// Tests the Term PowerShell AST classifier with a fake command, without running it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { externalPromptCommands } from '../aidiy_term/input-mode.mjs';

const powershell = process.env.AIDIY_TEST_POWERSHELL ?? (process.platform === 'win32' ? 'powershell.exe' : 'pwsh');
const init = fileURLToPath(new URL('../aidiy_term/powershell-init.ps1', import.meta.url));
const available = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command', '$PSVersionTable.PSVersion.ToString()'],
 { timeout: 10000 }).status === 0;

test('Term PowerShell: 単独の外部アプリだけを特定し、パイプと同名の関数は対象外', { skip: !available }, () => {
 const dir = mkdtempSync(join(tmpdir(), 'aidiy-term-external-'));
 try {
  const fixture = process.platform === 'win32' ? 'muse.cmd' : 'muse';
  writeFileSync(join(dir, fixture), process.platform === 'win32' ? '@exit /b 99\r\n' : '#!/bin/sh\nexit 99\n', { mode: 0o700 });
  const script = join(dir, 'probe.ps1');
  writeFileSync(script, [
   'param([string]$Init, [string]$Commands)',
   "$ErrorActionPreference = 'Stop'",
   '$tokens = $null; $issues = $null',
   '$ast = [System.Management.Automation.Language.Parser]::ParseFile($Init, [ref]$tokens, [ref]$issues)',
   'if ($issues.Count) { throw ($issues | Out-String) }',
   "$f = $ast.Find({param($item) $item -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $item.Name -eq 'global:Get-AiDiyExternalPromptCommand'}, $true)",
   '. ([scriptblock]::Create($f.Extent.Text))',
   "$global:AiDiyExternalCommands = @($Commands -split ',')",
   '$env:PATH = $PSScriptRoot + [IO.Path]::PathSeparator + $env:PATH',
   "if ((Get-AiDiyExternalPromptCommand 'muse --version') -ne 'muse') { throw 'application not identified' }",
   'foreach ($line in @(' + ["echo muse", "muse | select", "muse > file", "muse; echo hi", "grok", "& $command", ". muse", "./muse", 'muse "'].map(x => "'" + x + "'").join(',') + ')) {',
   "    if (Get-AiDiyExternalPromptCommand $line) { throw ('unexpected classifier match: ' + $line) }",
   '}',
   'function global:muse { }',
   "if (Get-AiDiyExternalPromptCommand 'muse') { throw 'shadowed function must not apply a profile' }",
   "'PASS'",
  ].join('\n'));
  const result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-File', script, init, externalPromptCommands.join(',')],
   { encoding: 'utf8', timeout: 20000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  assert.match(result.stdout, /PASS/);
 } finally { rmSync(dir, { recursive: true, force: true }); }
});
