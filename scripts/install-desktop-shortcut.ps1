# Creates a Windows Desktop shortcut that opens Horizon Daily in standalone app mode
# using Microsoft Edge or Google Chrome (falls back to default browser if neither is found).

$SiteUrl = "https://oxiondrax-a14xq.github.io/Horizon/"
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "Horizon Daily.lnk"
$IconPath = Join-Path $PSScriptRoot "..\docs\assets\icons\horizon.ico"

$Candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles (x86)\Google\Chrome\Application\chrome.exe",
    "$env:LocalAppData\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)

$Browser = $Candidates | Where-Object { Test-Path $_ } | Select-Object -First 1

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
if ($Browser) {
    $Shortcut.TargetPath = $Browser
    $Shortcut.Arguments = "--app=$SiteUrl"
    $Shortcut.Description = "Horizon Daily AI News"
} else {
    $Shortcut.TargetPath = $SiteUrl
    $Shortcut.Description = "Horizon Daily AI News"
}
if (Test-Path $IconPath) {
    $Shortcut.IconLocation = (Resolve-Path $IconPath).Path + ",0"
}
$Shortcut.Save()
Write-Host "Created desktop shortcut: $ShortcutPath"
Write-Host "Target: $($Shortcut.TargetPath) $($Shortcut.Arguments)"
Write-Host "Icon: $($Shortcut.IconLocation)"
