param(
  [string[]]$IpqcSearchRoots = @("X:\02-IPQC 2026"),
  [string[]]$DowntimeSearchRoots = @("Y:\26. MARIAM\6. material for dept meeting"),
  [string]$OutputDirectory = (Join-Path $env:LOCALAPPDATA "SupplyChainWorkbookFinder"),
  [switch]$InstallDailyTask
)

$ErrorActionPreference = "Stop"
$taskName = "Supply Chain Workbook Finder"

function Install-FinderTask {
  $scriptPath = (Resolve-Path -LiteralPath $PSCommandPath).Path
  $action = New-ScheduledTaskAction `
    -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
  $trigger = New-ScheduledTaskTrigger -Daily -At "6:00AM"
  $settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -MultipleInstances IgnoreNew `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
  $principal = New-ScheduledTaskPrincipal `
    -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Limited

  Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description "Find current IPQC and downtime workbooks on the mapped NAS shares." `
    -Force | Out-Null

  Write-Output "Installed daily task '$taskName' at 6:00 AM for the current user."
  Write-Output "It runs when that user is signed in so their NAS drive mappings are available."
}

function Find-WorkbookFiles {
  param(
    [string[]]$Roots,
    [scriptblock]$NameFilter,
    [string]$Category,
    [switch]$Recurse
  )

  $found = @()
  foreach ($root in $Roots) {
    if (-not (Test-Path -LiteralPath $root -PathType Container)) {
      $script:scanErrors += "$Category search folder is unavailable: $root"
      continue
    }

    $readErrors = @()
    $files = if ($Recurse) {
      Get-ChildItem -LiteralPath $root -File -Recurse `
        -ErrorAction SilentlyContinue -ErrorVariable readErrors
    } else {
      Get-ChildItem -LiteralPath $root -File `
        -ErrorAction SilentlyContinue -ErrorVariable readErrors
    }
    foreach ($readError in $readErrors) {
      $script:scanErrors += "$Category scan warning: $($readError.Exception.Message)"
    }

    foreach ($file in $files) {
      if ($file.Name.StartsWith("~$")) { continue }
      if (-not (& $NameFilter $file)) { continue }

      $found += [pscustomobject]@{
        Name = $file.Name
        FullPath = $file.FullName
        SizeBytes = $file.Length
        LastWriteTime = $file.LastWriteTime.ToString("o")
      }
    }
  }

  return @($found | Sort-Object FullPath -Unique)
}

if ($InstallDailyTask) {
  Install-FinderTask
  exit 0
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$logPath = Join-Path $OutputDirectory "workbook-finder.log"
$reportPath = Join-Path $OutputDirectory "workbooks-latest.json"
$scanErrors = @()
$year = (Get-Date).Year

$ipqcFiles = Find-WorkbookFiles -Roots $IpqcSearchRoots -Category "IPQC" -Recurse -NameFilter {
  param($file)
  $file.Name -match "(?i)IPQC" -and $file.Extension -match "(?i)^\.(xls|xlsx|xlsb)$"
}

$downtimeFiles = Find-WorkbookFiles -Roots $DowntimeSearchRoots -Category "Downtime" -NameFilter {
  param($file)
  $file.Name -match "(?i)COMPILE DATA DOWNTIME LEADPREP" -and $file.Extension -ieq ".xlsx"
}

$currentDowntime = @($downtimeFiles | Where-Object {
  $_.Name -match "(?i)^\d+\.\s*COMPILE DATA DOWNTIME LEADPREP\s+$year\.xlsx$"
})
if ($currentDowntime.Count -gt 1) {
  $scanErrors += "Multiple current-year downtime workbooks were found; review the report and remove the ambiguity."
}
$report = [ordered]@{
  scannedAt = (Get-Date).ToString("o")
  reportingYear = $year
  ipqcFiles = $ipqcFiles
  downtimeFiles = $downtimeFiles
  currentYearDowntimeFiles = $currentDowntime
  warnings = $scanErrors
}

$json = $report | ConvertTo-Json -Depth 5
Set-Content -LiteralPath $reportPath -Value $json -Encoding UTF8

$summary = "Found $($ipqcFiles.Count) IPQC workbook(s), $($downtimeFiles.Count) downtime candidate(s), and $($currentDowntime.Count) current-year downtime workbook(s)."
$logLine = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $summary"
Add-Content -LiteralPath $logPath -Value $logLine -Encoding UTF8
Write-Output $logLine
Write-Output "Report: $reportPath"

foreach ($warning in $scanErrors) {
  $warningLine = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] WARNING: $warning"
  Add-Content -LiteralPath $logPath -Value $warningLine -Encoding UTF8
  Write-Warning $warning
}

if ($ipqcFiles.Count -eq 0 -or $currentDowntime.Count -ne 1 -or $scanErrors.Count -gt 0) {
  exit 1
}

exit 0
