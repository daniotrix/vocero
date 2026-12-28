#!/bin/sh
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --omit=dev
(sleep 2; open http://localhost:3000) &
npm start
