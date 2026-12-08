# security/check-secrets.ps1
# Pemindaian riwayat penuh Git untuk mendeteksi potensi kebocoran secret/kredensial

$ErrorActionPreference = "Stop"

Write-Host "=== PEMINDAIAN SECRETS PADA RIWAYAT PENUH GIT ==="
$patterns = @(
    @{ Name = "RSA/SSH/PKCS8 Private Key"; Regex = "BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY" },
    @{ Name = "AWS Access Key"; Regex = "AKIA[0-9A-Z]{16}" },
    @{ Name = "GitHub Personal Access Token"; Regex = "ghp_[0-9a-zA-Z]{36}" },
    @{ Name = "Hardcoded SESSION_SECRET"; Regex = "SESSION_SECRET\s*=\s*['""][^'""]{8,}" }
)

$found = $false
foreach ($item in $patterns) {
    $matches = git log --all -G $item.Regex --oneline -- . ":(exclude)security/check-secrets.ps1" 2>$null
    if ($matches) {
        Write-Host "[TEMUAN] $($item.Name) ditemukan pada commit:" -ForegroundColor Red
        Write-Host $matches
        $found = $true
    }
}

$envFiles = git log --all --stat -- ".env" ".env.local" ".env.test" "*.pem" "*.key" 2>$null
if ($envFiles) {
    Write-Host "[TEMUAN] File sensitif ditemukan pada riwayat Git:" -ForegroundColor Red
    Write-Host $envFiles
    $found = $true
}

if (-not $found) {
    Write-Host "[BERSIH] Tidak ditemukan secret, private key, atau file .env pada seluruh riwayat Git." -ForegroundColor Green
}
