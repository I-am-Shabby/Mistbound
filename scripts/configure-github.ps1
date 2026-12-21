[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$Owner,

  [Parameter(Mandatory = $true)]
  [string]$Repo,

  [string]$Branch = 'main',

  [ValidateRange(1, 6)]
  [int]$RequiredApprovals = 1,

  [string[]]$RequiredChecks = @('quality', 'module-boundaries'),

  [switch]$RequireCodeOwnerReviews
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  throw 'GitHub CLI (gh) is required. Install it from https://cli.github.com/ and run gh auth login first.'
}

& gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'gh is not authenticated. Run: gh auth login'
}

$protectionPayload = @{
  required_status_checks = @{
    strict   = $true
    contexts = $RequiredChecks
  }
  enforce_admins = $true
  required_pull_request_reviews = @{
    dismiss_stale_reviews           = $true
    require_code_owner_reviews      = $RequireCodeOwnerReviews.IsPresent
    required_approving_review_count = $RequiredApprovals
    require_last_push_approval      = $true
  }
  restrictions = $null
  required_linear_history = $true
  allow_force_pushes = $false
  allow_deletions = $false
  block_creations = $false
  required_conversation_resolution = $true
  lock_branch = $false
  allow_fork_syncing = $true
} | ConvertTo-Json -Depth 8 -Compress

$protectionPayload | & gh api `
  --method PUT `
  -H 'Accept: application/vnd.github+json' `
  -H 'X-GitHub-Api-Version: 2022-11-28' `
  "repos/$Owner/$Repo/branches/$Branch/protection" `
  --input - | Out-Null

if ($LASTEXITCODE -ne 0) {
  throw "Failed to protect branch '$Branch'. Confirm the branch exists and the token has admin permission."
}

$repoPayload = @{
  allow_squash_merge        = $true
  allow_merge_commit        = $false
  allow_rebase_merge        = $false
  allow_auto_merge          = $true
  delete_branch_on_merge    = $true
  has_discussions           = $true
  has_issues                = $true
  has_projects              = $false
  has_wiki                  = $false
} | ConvertTo-Json -Compress

$repoPayload | & gh api `
  --method PATCH `
  -H 'Accept: application/vnd.github+json' `
  -H 'X-GitHub-Api-Version: 2022-11-28' `
  "repos/$Owner/$Repo" `
  --input - | Out-Null

if ($LASTEXITCODE -ne 0) {
  throw 'Branch protection succeeded, but repository merge/discussion settings could not be updated.'
}

& gh api "repos/$Owner/$Repo/pages" *> $null
if ($LASTEXITCODE -ne 0) {
  @{ build_type = 'workflow' } | ConvertTo-Json -Compress | & gh api `
    --method POST `
    -H 'Accept: application/vnd.github+json' `
    -H 'X-GitHub-Api-Version: 2022-11-28' `
    "repos/$Owner/$Repo/pages" `
    --input - | Out-Null

  if ($LASTEXITCODE -ne 0) {
    Write-Warning 'Repository settings updated, but GitHub Pages could not be enabled automatically. Enable it manually under Settings -> Pages.'
  }
}

Write-Host "Configured $Owner/$Repo: protected '$Branch', required checks: $($RequiredChecks -join ', ')."
Write-Host 'Review Settings -> Security and enable private vulnerability reporting, Dependabot alerts, and secret scanning.'
