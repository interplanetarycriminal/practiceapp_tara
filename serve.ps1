# Run TARA from this folder with nothing but Windows PowerShell (5.1 or later).
# start-windows.bat uses this only when neither Python nor Node is installed.
# It answers this computer only (localhost), and sends nothing anywhere.
param([int]$Port = 8437, [switch]$NoOpen)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'
  '.txt' = 'text/plain; charset=utf-8'; '.py' = 'text/plain; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'
  '.woff2' = 'font/woff2'; '.wasm' = 'application/wasm'
  # sent as they are, never as Content-Encoding: the app unpacks them itself
  '.gz' = 'application/gzip'; '.zip' = 'application/zip'; '.whl' = 'application/zip'
}

function Test-Tara([int]$p) {
  # is this app already being served on that port?
  try {
    $r = [Net.WebRequest]::Create("http://localhost:$p/manifest.json")
    $r.Timeout = 1500
    $r.Proxy = $null
    $s = $r.GetResponse()
    $t = (New-Object IO.StreamReader($s.GetResponseStream())).ReadToEnd()
    $s.Close()
    return $t -match '"short_name":\s*"TARA"'
  } catch { return $false }
}

$listener = $null
$url = ''
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $url = "http://localhost:$p/"
  $try = New-Object Net.HttpListener
  $try.Prefixes.Add($url)
  try { $try.Start(); $listener = $try; break }
  catch {
    if (Test-Tara $p) {
      Write-Host "TARA is already running at $url"
      if (-not $NoOpen) { Start-Process $url }
      exit 0
    }
  }
}
if ($null -eq $listener) { Write-Host 'No free port was found.'; exit 1 }

Write-Host ''
Write-Host "  TARA is running at  $url"
Write-Host ''
Write-Host '  Keep this window open while you learn. Close it to stop.'
Write-Host ''
if (-not $NoOpen) { Start-Process $url }

try {
  while ($listener.IsListening) {
    # wait in short steps so that Ctrl+C is heard
    $wait = $listener.GetContextAsync()
    while (-not $wait.AsyncWaitHandle.WaitOne(250)) { }
    $ctx = $wait.GetAwaiter().GetResult()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath).Replace('/', '\').TrimStart('\')
      $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $rel))
      $inside = ($file.TrimEnd('\') -eq $root) -or $file.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase)
      $hidden = @($rel.Split('\') | Where-Object { $_.StartsWith('.') }).Count -gt 0
      $res.Headers['Cache-Control'] = 'no-cache'
      if ($inside -and -not $hidden -and [IO.Directory]::Exists($file)) {
        if ($req.Url.AbsolutePath.EndsWith('/')) { $file = [IO.Path]::Combine($file, 'index.html') }
        else { $res.Redirect($req.Url.AbsolutePath + '/'); $res.StatusCode = 301; continue }
      }
      if (-not $inside -or $hidden -or -not [IO.File]::Exists($file)) { $res.StatusCode = 404; continue }

      $when = [IO.File]::GetLastWriteTimeUtc($file).ToString('R')
      $res.Headers['Last-Modified'] = $when
      if ($req.Headers['If-Modified-Since'] -eq $when) { $res.StatusCode = 304; continue }

      $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
      if (-not $type) { $type = 'application/octet-stream' }
      $res.ContentType = $type
      $in = [IO.File]::OpenRead($file)
      try {
        $res.ContentLength64 = $in.Length
        if ($req.HttpMethod -ne 'HEAD') { $in.CopyTo($res.OutputStream) }
      } finally { $in.Close() }
    } catch {
      # a tab closed half way through a file: nothing to do
    } finally {
      try { $res.Close() } catch { }
    }
  }
} finally {
  $listener.Close()
}
