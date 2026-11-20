# Production workbook finder

`find_production_workbooks.ps1` searches the configured NAS folders each day and
writes a JSON inventory and run log under
`%LOCALAPPDATA%\SupplyChainWorkbookFinder`. It finds IPQC `.xls`, `.xlsx`, and
`.xlsb` workbooks and the current-year downtime workbook. It does not import or
modify workbook data; use the ERP's import pages after reviewing the inventory.

The default roots match the plant's current locations:

- IPQC: `X:\02-IPQC 2026` (the current NAS mapping)
- Downtime: `Y:\26. MARIAM\6. material for dept meeting`

If the NAS locations differ, edit the defaults at the top of the script before
installing the task. The account running the script must have access to those
folders and mapped drives.

Run a scan once:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\find_production_workbooks.ps1
```

Install or update the daily 6:00 AM Windows Scheduled Task:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\find_production_workbooks.ps1 -InstallDailyTask
```

The task runs as the current user only while signed in, so mapped NAS drives
remain available. If a folder is unavailable or no current-year downtime
workbook is found, the script records a warning and exits with an error so the
Scheduled Task History shows the failed scan.
