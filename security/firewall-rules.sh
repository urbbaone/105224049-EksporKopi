#!/usr/bin/env bash
# security/firewall-rules.sh
# Konfigurasi Firewall Host (UFW) untuk VM / Server Produksi
# Prinsip: Default Deny Inbound, hanya port publik yang diperlukan terbuka (22/SSH, 80/HTTP, 443/HTTPS)
# Port internal 3000 (Next.js) dan 5432 (PostgreSQL) TIDAK BOLEH terbuka ke jaringan eksternal.

set -euo pipefail

echo "[*] Menerapkan kebijakan default UFW..."
sudo ufw default deny incoming
sudo ufw default allow outgoing

echo "[*] Membuka hanya layanan yang diperlukan..."
sudo ufw allow 22/tcp comment "SSH (Key-only, hardened)"
sudo ufw allow 80/tcp comment "HTTP (Redirect to HTTPS)"
sudo ufw allow 443/tcp comment "HTTPS (Nginx Reverse Proxy TLS 1.2/1.3)"

echo "[*] Memastikan port internal tertutup dari publik..."
sudo ufw deny 3000/tcp comment "Block direct access to Next.js backend"
sudo ufw deny 5432/tcp comment "Block direct access to PostgreSQL"

echo "[*] Mengaktifkan UFW..."
sudo ufw --force enable
sudo ufw status verbose
