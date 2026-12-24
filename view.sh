#!/bin/bash
# view.sh out.jpg "js" [w h]
cd "$(dirname "$0")" && npx esbuild src/viewer.js --bundle --outfile=/tmp/viewer/v.js --log-level=error --loader:.woff2=dataurl && { echo '<!doctype html><style>'; cat src/fonts.css; echo '</style><body>'; } > /tmp/viewer/i.html; echo '<script src=v.js></script>' >> /tmp/viewer/i.html && node test/shot.mjs file:///tmp/viewer/i.html "$1" "$2" ${3:-1500} ${4:-1100}
