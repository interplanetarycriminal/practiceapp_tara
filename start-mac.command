#!/bin/sh
# Double-click me. I use Python if you have it, then Node, then the Ruby that comes with the Mac.
# First time: if macOS says it cannot check this file, right-click it and choose Open.
cd "$(dirname "$0")" || exit 1
PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

# /usr/bin/python3 on a fresh Mac only offers to install developer tools, so ask before touching it
py="$(command -v python3)"
if [ -n "$py" ] && { [ "$py" != "/usr/bin/python3" ] || xcode-select -p >/dev/null 2>&1; }; then
  if "$py" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)' 2>/dev/null; then
    exec "$py" serve.py "$@"
  fi
fi
if node -e 'process.exit(+process.versions.node.split(".")[0] >= 16 ? 0 : 1)' 2>/dev/null; then
  exec node serve.mjs "$@"
fi
if ruby -rwebrick -e 'exit 0' 2>/dev/null; then
  echo
  echo "  TARA is running at  http://localhost:8437/"
  echo "  Keep this window open while you learn. Ctrl+C stops it."
  echo
  (sleep 1; open "http://localhost:8437/") &
  exec ruby -rwebrick -e '
    t = WEBrick::HTTPUtils::DefaultMimeTypes.merge("js" => "text/javascript", "mjs" => "text/javascript", "json" => "application/json",
      "wasm" => "application/wasm", "svg" => "image/svg+xml", "woff2" => "font/woff2", "gz" => "application/gzip", "html" => "text/html; charset=utf-8")
    s = WEBrick::HTTPServer.new(BindAddress: "127.0.0.1", Port: 8437, DocumentRoot: Dir.pwd, MimeTypes: t, AccessLog: [], Logger: WEBrick::Log.new(File::NULL))
    trap("INT") { s.shutdown }
    s.start'
fi
echo "TARA needs Python 3 or Node to run from a folder. The quickest way: install Python from https://www.python.org/downloads/ and open this file again."
exit 1
