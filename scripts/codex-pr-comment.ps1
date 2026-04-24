<#
.SYNOPSIS
Runs the repo-scoped Codex code-review skill for a specific GitHub PR and posts the result.

.EXAMPLE
.\scripts\codex-pr-comment.ps1 -PrNumber 15

.EXAMPLE
.\scripts\codex-pr-comment.ps1 15 -DryRun
#>

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [ValidateRange(1, [int]::MaxValue)]
  [int] $PrNumber,

  # Prints the generated review and skips the GitHub comment write.
  [switch] $DryRun,

  # Updates the authenticated user's last PR comment instead of creating a new one.
  [switch] $EditLast,

  # Useful for debugging or keeping a permanent copy of the generated review.
  [string] $OutputPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Invoke-Native {
  param(
    [Parameter(Mandatory = $true)]
    [string] $FilePath,

    [Parameter(Mandatory = $true)]
    [string[]] $Arguments,

    [string] $InputText
  )

  if ($PSBoundParameters.ContainsKey("InputText")) {
    $InputText | & $FilePath @Arguments
  } else {
    & $FilePath @Arguments
  }

  if ($LASTEXITCODE -ne 0) {
    throw "$FilePath failed with exit code $LASTEXITCODE."
  }
}

foreach ($command in @("git", "gh", "codex")) {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
    throw "Required command not found: $command"
  }
}

$repoRoot = (& git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($repoRoot)) {
  throw "This script must be run inside a Git repository."
}

Set-Location $repoRoot

$prJson = & gh pr view $PrNumber --json number,title,body,headRefName,baseRefName,url,state
if ($LASTEXITCODE -ne 0) {
  throw "Unable to read PR #$PrNumber with gh."
}

$pr = $prJson | ConvertFrom-Json
if ($pr.state -ne "OPEN") {
  throw "PR #$PrNumber is $($pr.state), not OPEN."
}

$baseRemoteRef = "origin/$($pr.baseRefName)"
$headRemoteRef = "origin/pr/$PrNumber/head"

# Fetch explicit refs so the review target is the PR number, not whichever branch is checked out.
Invoke-Native "git" @(
  "fetch",
  "--no-tags",
  "origin",
  "+refs/heads/$($pr.baseRefName):refs/remotes/$baseRemoteRef",
  "+refs/pull/$PrNumber/head:refs/remotes/$headRemoteRef"
)

if ([string]::IsNullOrWhiteSpace($OutputPath)) {
  $OutputPath = Join-Path ([System.IO.Path]::GetTempPath()) "codex-review-pr-$PrNumber.md"
}

$prompt = @"
Use `$code-review.

Review GitHub PR #$PrNumber and return only the final PR review comment.

PR URL: $($pr.url)
PR title: $($pr.title)
Base branch: $($pr.baseRefName)
Head branch: $($pr.headRefName)

PR body:
$($pr.body)

Review these exact refs, not the current working tree:

- git diff --stat "$baseRemoteRef...$headRemoteRef"
- git diff "$baseRemoteRef...$headRemoteRef"
- git log --oneline "$baseRemoteRef...$headRemoteRef"

Apply the repository testing strategy from docs/development/tdd-rules.md.
Do not modify files.
"@

Invoke-Native "codex" @(
  "exec",
  "--sandbox",
  "read-only",
  "--ask-for-approval",
  "never",
  "--output-last-message",
  $OutputPath,
  "-"
) $prompt

$reviewText = Get-Content -Raw $OutputPath
if ([string]::IsNullOrWhiteSpace($reviewText)) {
  throw "Codex produced an empty review at $OutputPath."
}

$commentText = "<!-- codex-cli-pr-review pr=$PrNumber -->`n$reviewText"
Set-Content -NoNewline -Path $OutputPath -Value $commentText

if ($DryRun) {
  Get-Content -Raw $OutputPath
  Write-Host "`nDry run enabled. Skipped GitHub comment for PR #$PrNumber."
  exit 0
}

$commentArgs = @("pr", "comment", $PrNumber.ToString(), "--body-file", $OutputPath)
if ($EditLast) {
  $commentArgs += @("--edit-last", "--create-if-none")
}

Invoke-Native "gh" $commentArgs
Write-Host "Posted Codex review to PR #${PrNumber}: $($pr.url)"
