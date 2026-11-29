[CmdletBinding()]
param([string]$ReleaseTag)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $root
try {
    $branch = git branch --show-current
    if ($branch -ne 'techpanda-custom') { throw "Switch to techpanda-custom first (current branch: $branch)." }
    if ((git status --porcelain | Where-Object { $_ -notmatch '^\?\?' }).Count -gt 0) { throw 'Commit or stash tracked changes before merging an upstream release.' }

    # Fetch immutable tags without pruning or rewriting upstream history.
    git fetch origin --tags
    if ($LASTEXITCODE) { throw 'Could not fetch upstream tags.' }
    if (-not $ReleaseTag) {
        $tags = git ls-remote --refs --tags origin 'refs/tags/v*' | ForEach-Object {
            if ($_ -match 'refs/tags/(v\d+\.\d+\.\d+)$') { [pscustomobject]@{ Name = $Matches[1]; Version = [version]$Matches[1].Substring(1) } }
        }
        $ReleaseTag = ($tags | Sort-Object Version -Descending | Select-Object -First 1).Name
    }
    if (-not $ReleaseTag -or $ReleaseTag -notmatch '^v\d+\.\d+\.\d+$') { throw "No stable upstream release tag found: $ReleaseTag" }
    if (-not (git tag --list $ReleaseTag)) { throw "Fetched release tag $ReleaseTag is not present locally." }
    Write-Host "Merging official $ReleaseTag into techpanda-custom..."
    git merge --no-ff --no-edit $ReleaseTag
    if ($LASTEXITCODE) { throw 'Merge failed or has conflicts. Resolve conflicts, then run registry verification, build, and tests.' }

    # Upstream releases can change inherited workflows. Stop here if a merge restores
    # automatic validation/publishing or removes the downstream's manual release gates.
    $requiredManualOnly = @(
        '.github/workflows/techpanda-ci.yml',
        '.github/workflows/hacs-check.yml',
        '.github/workflows/shop-check.yml',
        '.github/workflows/pages.yml'
    )
    foreach ($relativePath in $requiredManualOnly) {
        $workflowPath = Join-Path $root $relativePath
        if (-not (Test-Path -LiteralPath $workflowPath)) { throw "Upstream merge removed required downstream workflow: $relativePath" }
        $workflowText = [IO.File]::ReadAllText($workflowPath)
        if ($workflowText -match '(?m)^\s*(push|pull_request|schedule|release):') {
            throw "Upstream merge restored an automatic trigger in $relativePath. Review and reapply downstream workflow policy before continuing."
        }
    }
    foreach ($relativePath in @('.github/workflows/ci.yml', '.github/workflows/release.yml')) {
        if (Test-Path -LiteralPath (Join-Path $root $relativePath)) {
            throw "Upstream merge restored a disabled inherited workflow: $relativePath. Review and remove or explicitly justify it before continuing."
        }
    }
    $upstreamWatchPath = Join-Path $root '.github/workflows/techpanda-upstream-watch.yml'
    if (-not (Test-Path -LiteralPath $upstreamWatchPath)) { throw 'Upstream merge removed the weekly TechPanda upstream release watch.' }
    $upstreamWatch = [IO.File]::ReadAllText($upstreamWatchPath)
    if ($upstreamWatch -notmatch '(?m)^\s*schedule:' -or $upstreamWatch -notmatch '(?m)^\s*workflow_dispatch:' -or $upstreamWatch -notmatch '23 8 \* \* 1' -or $upstreamWatch -match '(?i)\b(git merge|npm run build|Build-NeonPlan|Deploy-NeonPlan|ha core restart)\b') {
        throw 'Upstream watch schedule or report-only behavior changed. Review before continuing.'
    }

    $upstreamVersion = $ReleaseTag.Substring(1)
    $downstreamVersion = "$upstreamVersion.1"
    $downstreamTag = "v$downstreamVersion"
    $manifestPath = Join-Path $root 'custom_components/neonplan3d/manifest.json'
    $manifestText = [IO.File]::ReadAllText($manifestPath)
    $manifestText = [regex]::Replace($manifestText, '"version"\s*:\s*"[^"]+"', '"version": "' + $downstreamVersion + '"')
    [IO.File]::WriteAllText($manifestPath, $manifestText, [Text.UTF8Encoding]::new($false))
    $releasePath = Join-Path $root 'techpanda/release.json'
    $release = Get-Content -Raw -LiteralPath $releasePath | ConvertFrom-Json
    $release.upstream_tag = $ReleaseTag
    $release.upstream_version = $upstreamVersion
    $release.downstream_version = $downstreamVersion
    $release.release_tag = $downstreamTag
    $release.release_status = 'prepared-not-published'
    [IO.File]::WriteAllText($releasePath, ($release | ConvertTo-Json -Depth 8) + "`n", [Text.UTF8Encoding]::new($false))
    Write-Host "Downstream version prepared: $downstreamTag (upstream baseline $ReleaseTag)"

    python techpanda/furniture/verify_registry.py --upstream-tag $ReleaseTag
    if ($LASTEXITCODE) { throw 'The TechPanda registry overlay or an official key was lost; inspect the merge before proceeding.' }
    Import-Module (Join-Path $root 'scripts/NeonPlan.Dev.psm1') -Force -DisableNameChecking
    Build-NeonPlan
    Test-NeonPlan
    Write-Host "Upstream merge $ReleaseTag built and tested. No remote deployment was performed."
}
finally { Pop-Location }
