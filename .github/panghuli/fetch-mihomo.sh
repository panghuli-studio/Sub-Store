#!/bin/sh
# Downloads the pinned mihomo release for both image architectures into mihomo/linux-<arch>/
# and checks each against the pinned SHA256. The image copies them in; the backend tests use
# the amd64 one (this script puts it on PATH when run under GitHub Actions).
set -eu
. .github/panghuli/mihomo.env
base="https://github.com/panghuli-studio/mihomo/releases/download/${MIHOMO_VERSION}"
fetch() {
  arch=$1 asset=$2 sha=$3
  mkdir -p "mihomo/linux-${arch}"
  curl -fsSL --retry 3 --max-time 600 -o "mihomo/${arch}.gz" "${base}/${asset}-${MIHOMO_VERSION}.gz"
  echo "${sha}  mihomo/${arch}.gz" | sha256sum -c -
  gunzip -c "mihomo/${arch}.gz" > "mihomo/linux-${arch}/mihomo"
  chmod +x "mihomo/linux-${arch}/mihomo"
  rm "mihomo/${arch}.gz"
}
fetch amd64 mihomo-linux-amd64-compatible "$MIHOMO_SHA256_AMD64"
fetch arm64 mihomo-linux-arm64 "$MIHOMO_SHA256_ARM64"
if [ -n "${GITHUB_PATH:-}" ]; then echo "$PWD/mihomo/linux-amd64" >> "$GITHUB_PATH"; fi
