#!/bin/sh
set -e
node content.mjs
npx tsc -p .
npx esbuild src/vendor.ts --bundle --format=esm --minify --define:process.env.NODE_ENV='"production"' --outfile=public/vendor.js --log-level=warning
npx esbuild src/app.tsx --bundle --format=esm --charset=utf8 --external:./vendor.js --outfile=public/app.js --log-level=warning
npx tailwindcss -i src/style.css -o public/app.css 2>/dev/null
