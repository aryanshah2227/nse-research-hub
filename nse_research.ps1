<#
  nse_research.ps1  —  helper used by fetch_research.js

  Fetches NSE corporate announcements for each watchlist symbol. Node.js can't
  reach NSE directly, so this uses Windows' built-in web client (which NSE
  accepts) and prints the results as JSON for the Node script to use.

  NSE's edge (Akamai) throws the occasional "Access Denied", so every request
  is retried a few times.

  You normally don't run this yourself — run:  node fetch_research.js
#>
param([string[]]$Symbols = @(), [int]$Days = 45)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

# When this script is launched with -File, a comma-joined list (RELIANCE,TCS)
# arrives as a single string. Split it back into individual symbols.
$Symbols = @($Symbols | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })

$hdr = @{
  "User-Agent"      = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
  "Accept"          = "application/json,text/html"
  "Accept-Language" = "en-US,en;q=0.9"
}
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

function Invoke-NSE {
  param([string]$Uri, [int]$Retries = 4)
  for ($i = 1; $i -le $Retries; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $Uri -WebSession $session -Headers $hdr -TimeoutSec 25 -UseBasicParsing
      if ($r.Content -match "Access Denied") { throw "Access Denied body" }
      return $r
    } catch {
      if ($i -eq $Retries) { throw }
      Start-Sleep -Milliseconds (700 * $i)
    }
  }
}

# Prime cookies.
Invoke-NSE -Uri "https://www.nseindia.com" | Out-Null

$to   = (Get-Date).ToString("dd-MM-yyyy")
$from = (Get-Date).AddDays(-$Days).ToString("dd-MM-yyyy")

$bysymbol = [ordered]@{}
foreach ($sym in $Symbols) {
  try {
    $u = "https://www.nseindia.com/api/corporate-announcements?index=equities&symbol=" +
         [uri]::EscapeDataString($sym) + "&from_date=$from&to_date=$to"
    $j = (Invoke-NSE -Uri $u).Content | ConvertFrom-Json
    $arr = if ($j -is [array]) { $j } elseif ($j.data) { $j.data } else { @() }
    $bysymbol[$sym] = @($arr | ForEach-Object {
      [ordered]@{
        date       = $_.an_dt
        subject    = $_.desc
        detail     = $_.attchmntText
        attachment = $_.attchmntFile
        broadcast  = $_.exchdisstime
      }
    })
  } catch {
    $bysymbol[$sym] = @()
  }
  Start-Sleep -Milliseconds 400
}

[ordered]@{
  generated     = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
  days          = $Days
  announcements = $bysymbol
} | ConvertTo-Json -Depth 10 -Compress
