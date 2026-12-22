@echo off
setlocal
title TARA
rem Double-click me. I use Python if you have it, then Node, then plain Windows PowerShell.

pushd "%~dp0"
if not exist "serve.py" goto notunzipped
if not exist "index.html" goto notunzipped

py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)" >nul 2>nul
if not errorlevel 1 (
  py -3 serve.py %*
  goto done
)

python -c "import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)" >nul 2>nul
if not errorlevel 1 (
  python serve.py %*
  goto done
)

node -e "process.exit(+process.versions.node.split('.')[0] >= 16 ? 0 : 1)" >nul 2>nul
if not errorlevel 1 (
  node serve.mjs %*
  goto done
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
goto done

:notunzipped
echo.
echo   The rest of TARA is not next to this file.
echo   If you opened a .zip, choose "Extract all" first, then double-click start-windows.bat in the new folder.
echo.
pause
exit /b 1

:done
if errorlevel 1 (
  echo.
  echo   Something stopped TARA from starting. The message above says what.
  echo.
  pause
)
popd
endlocal
