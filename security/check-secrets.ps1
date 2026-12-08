# security/check-secrets.ps1
# Pemindaian riwayat penuh Git untuk mendeteksi potensi kebocoran secret/kredensial

$ErrorActionPreference = "Stop"

Write-Host "=== PEMINDAIAN SECRETS PADA RIWAYAT PENUH GIT ==="
$patterns = @(
    "BEGIN RSA PRIVATE KEY",
    "BEGIN OPENSSH PRIVATE KEY",
    "BEGIN PRIVATE KEY",
    "AKIA[0-9A-Z]{16}",
    "ghp_[0-9a-zA-Z]{36}",
    "coffee_secure_pass",
    "SESSION_SECRET\s*=\s*['""][^'""]{8,}"
)

$found = $false
foreach ($pat in $patterns) {
    $matches = git log --all -S $pat --oneline 2>$null
    if ($matches) {
        Write-Host "[TEMUAN] Pola '$pat' ditemukan pada commit:" -ForegroundColor Red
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
