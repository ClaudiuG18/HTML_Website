@echo off
setlocal
cd /d "%~dp0"
set "DATA_DIR=%~dp0data"
set "PORT=3080"
set "NODE_ENV=development"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" || goto neednode
if not exist "node_modules\.ready" (
  call npm.cmd ci --include=optional || goto error
  echo ok>node_modules\.ready
)
call npm.cmd run setup || goto error
echo.
echo Site: http://127.0.0.1:3080/
echo CMS:  http://127.0.0.1:3080/admin/
echo Pastreaza fereastra deschisa. Ctrl+C opreste serverul.
call npm.cmd start
goto end
:neednode
echo Instaleaza Node.js 24 LTS cu npm si redeschide acest fisier.
:error
echo Pornirea a esuat. Verifica mesajul de mai sus.
:end
pause
