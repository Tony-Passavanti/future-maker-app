<#
.SYNOPSIS
Smoke test for scripts/codex-pr-comment.ps1.

Runs the main script against a real open PR with -DryRun so no comment is
posted, then verifies the generated dry-run output:
  - main script exits cleanly
  - output file is produced and non-empty
  - output contains the <!-- codex-cli-pr-review pr=<n> --> sentinel marker
  - output starts with the visible Codex Code Review header

Not wired into CI — the inner `codex exec` call costs tokens and takes
~30-60s, so this is a developer opt-in test run manually when editing
codex-pr-comment.ps1.

.EXAMPLE
.\scripts\codex-pr-comment.smoke.ps1 -PrNumber 15
#>

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [ValidateRange(1, [int]::MaxValue)]
  [int] $PrNumber
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$mainScript = Join-Path $scriptRoot "codex-pr-comment.ps1"
if (-not (Test-Path $mainScript)) {
  throw "Cannot find main script at $mainScript."
}

$tempOut = Join-Path ([System.IO.Path]::GetTempPath()) `
  "codex-smoke-pr-$PrNumber-$([guid]::NewGuid().ToString('N')).md"

function Assert-True {
  param([bool] $Condition, [string] $Message)
  if (-not $Condition) { throw "SMOKE FAIL: $Message" }
}

try {
  & $mainScript -PrNumber $PrNumber -DryRun -OutputPath $tempOut | Out-Null

  Assert-True (Test-Path $tempOut) "Expected output file at $tempOut, not found."

  $content = Get-Content -Raw -Path $tempOut
  Assert-True (-not [string]::IsNullOrWhiteSpace($content)) `
    "Dry-run output file is empty."

  $sentinel = "<!-- codex-cli-pr-review pr=$PrNumber -->"
  Assert-True ($content.Contains($sentinel)) `
    "Dry-run output missing sentinel marker '$sentinel'."

  Assert-True ($content.Contains("# Codex Code Review")) `
    "Dry-run output missing visible Codex Code Review header."

  Write-Host ("SMOKE OK: PR #{0} dry-run produced {1} chars with sentinel and header present." `
    -f $PrNumber, $content.Length)
} finally {
  if (Test-Path $tempOut) {
    Remove-Item -Force -ErrorAction SilentlyContinue -Path $tempOut
  }
}
