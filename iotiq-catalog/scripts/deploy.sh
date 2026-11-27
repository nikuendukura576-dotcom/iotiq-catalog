#!/usr/bin/env bash
# Deploy helper. Usage:
#   scripts/deploy.sh public [dir]   push the built public site to Cloudflare Pages (CDN)
#   scripts/deploy.sh owner          install/refresh the owner site on this server (run as root)
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  public)
    : "${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN}" "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID}" "${CF_PAGES_PROJECT:?set CF_PAGES_PROJECT}"
    npx --yes wrangler@4.20.0 pages deploy "${2:-public-site/dist}" --project-name "$CF_PAGES_PROJECT" --branch main --commit-dirty=true
    ;;
  owner)
    id iotiq >/dev/null 2>&1 || useradd --system --home /var/lib/iotiq --shell /usr/sbin/nologin iotiq
    install -d -m 700 -o root -g root /etc/iotiq
    test -f /etc/iotiq/owner.env || { echo 'Create /etc/iotiq/owner.env (mode 600) from .env.example first.' >&2; exit 1; }
    npm ci --omit=dev
    install -d -m 700 -o iotiq -g iotiq /var/lib/iotiq
    install -m 644 deploy/iotiq-owner.service /etc/systemd/system/iotiq-owner.service
    install -m 644 deploy/Caddyfile /etc/caddy/Caddyfile
    systemctl daemon-reload && systemctl enable --now iotiq-owner && systemctl reload caddy
    ;;
  *) echo "usage: $0 public [dir] | owner" >&2; exit 1 ;;
esac
