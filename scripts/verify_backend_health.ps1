param(
    [Parameter(Mandatory = $true)]
    [string]$BaseUrl
)

$target = $BaseUrl.TrimEnd("/") + "/health"

try {
    $response = Invoke-RestMethod -Uri $target -Method Get -TimeoutSec 15
    Write-Host "Health check OK: $target"
    $response | ConvertTo-Json -Depth 8
    exit 0
}
catch {
    Write-Error "Health check failed: $target"
    Write-Error $_
    exit 1
}
