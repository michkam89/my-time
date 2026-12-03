#!/usr/bin/env bash
# Składa stronę: site/ + kopia app/ jako /demo z danymi tylko w pamięci
set -euo pipefail
rm -rf _site
cp -r site _site
cp -r app _site/demo
sed -i 's/const DEMO = false;/const DEMO = true;/' _site/demo/index.html
grep -q 'const DEMO = true;' _site/demo/index.html
touch _site/.nojekyll
