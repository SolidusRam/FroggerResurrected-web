#!/usr/bin/env bash
# Pubblica web/dist sul ramo gh-pages di origin (GitHub Pages da ramo).
# Il ramo contiene solo il sito compilato, in un unico commit sostituito ogni volta.
set -euo pipefail
QUI="$(cd "$(dirname "$0")" && pwd)"
DIST="$QUI/../dist"
REPO="$(git -C "$QUI" rev-parse --show-toplevel)"
SRC="$(git -C "$REPO" rev-parse --short HEAD)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -r "$DIST"/. "$TMP"/
touch "$TMP/.nojekyll"   # niente Jekyll: i file vanno serviti così come sono
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$REPO" config user.name)" -c user.email="$(git -C "$REPO" config user.email)" \
    commit -q -m "Sito compilato da $SRC"
git push -f "$(git -C "$REPO" remote get-url origin)" gh-pages
