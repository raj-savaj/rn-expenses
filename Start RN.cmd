@echo off
cd /d "%~dp0"
if not exist dist\ledger\browser\index.html call npm.cmd run build
if not exist dist\ledger\browser\index.html (pause & exit /b)
echo Open http://127.0.0.1:4210/ in your browser. Keep this window open.
python -m http.server 4210 --bind 127.0.0.1 --directory dist/ledger/browser
