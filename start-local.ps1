$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'AirTrail: abre http://localhost:8767 no browser. Ctrl+C para parar.'
python -m http.server 8767 --bind 127.0.0.1
