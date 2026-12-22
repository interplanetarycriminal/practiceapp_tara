#!/bin/sh
# Run me: ./start-linux.sh   I use Python if you have it, then Node.
cd "$(dirname "$0")" || exit 1

if python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)' 2>/dev/null; then
  exec python3 serve.py "$@"
fi
if node -e 'process.exit(+process.versions.node.split(".")[0] >= 16 ? 0 : 1)' 2>/dev/null; then
  exec node serve.mjs "$@"
fi
echo "TARA needs Python 3 or Node 16 to run from a folder. Most systems have one: try 'sudo apt install python3'."
exit 1
