#!/bin/bash
# usage: build.sh <src.tsx> <outname>   (bundles with the test shim; appends test-only exports)
set -e
cd "$(dirname "$0")"
src=$1; out=$2
cp $src _app_$out.tsx
sed "s#APP#./_app_$out.tsx#" entry.tsx > _entry_$out.tsx
npx esbuild _entry_$out.tsx --bundle --outfile=dist/$out.js --alias:grok/canvas=./grok-canvas.tsx --jsx=automatic --target=es2020 --log-level=warning
cat > dist/$out.html <<H
<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}</style></head><body><div id="root"></div><script src="$out.js"></script></body></html>
H
