@echo off
REM Chrome代理插件打包脚本 (Windows版本)
REM 用于创建可离线安装的插件包

setlocal enabledelayedexpansion

echo [INFO] 开始打包Chrome代理插件...

REM 获取脚本目录
set "SCRIPT_DIR=%~dp0"
set "PROJECT_DIR=%SCRIPT_DIR%"
set "BUILD_DIR=%PROJECT_DIR%build"
set "DIST_DIR=%PROJECT_DIR%dist"

REM 获取版本号
for /f "tokens=2 delims=:, " %%a in ('findstr "version" "%PROJECT_DIR%manifest.json"') do (
    set "VERSION=%%a"
    set "VERSION=!VERSION:"=!"
)

set "PACKAGE_NAME=chrome-proxy-extension-v!VERSION!"

echo [INFO] 插件版本: !VERSION!
echo [INFO] 项目目录: %PROJECT_DIR%

REM 创建构建目录
echo [INFO] 创建构建目录...
if exist "%BUILD_DIR%" rmdir /s /q "%BUILD_DIR%"
if exist "%DIST_DIR%" rmdir /s /q "%DIST_DIR%"
mkdir "%BUILD_DIR%"
mkdir "%DIST_DIR%"

REM 复制插件文件
echo [INFO] 复制插件文件...
copy "%PROJECT_DIR%manifest.json" "%BUILD_DIR%\" >nul
copy "%PROJECT_DIR%background.js" "%BUILD_DIR%\" >nul
copy "%PROJECT_DIR%popup.html" "%BUILD_DIR%\" >nul
copy "%PROJECT_DIR%popup.css" "%BUILD_DIR%\" >nul
copy "%PROJECT_DIR%popup.js" "%BUILD_DIR%\" >nul

REM 复制图标目录
echo [INFO] 复制图标文件...
xcopy "%PROJECT_DIR%icons" "%BUILD_DIR%\icons\" /e /i /q

REM 验证必要文件
echo [INFO] 验证必要文件...
set "missing_files="

if not exist "%BUILD_DIR%\manifest.json" set "missing_files=!missing_files! manifest.json"
if not exist "%BUILD_DIR%\background.js" set "missing_files=!missing_files! background.js"
if not exist "%BUILD_DIR%\popup.html" set "missing_files=!missing_files! popup.html"
if not exist "%BUILD_DIR%\popup.css" set "missing_files=!missing_files! popup.css"
if not exist "%BUILD_DIR%\popup.js" set "missing_files=!missing_files! popup.js"
if not exist "%BUILD_DIR%\icons\icon16.png" set "missing_files=!missing_files! icons/icon16.png"
if not exist "%BUILD_DIR%\icons\icon32.png" set "missing_files=!missing_files! icons/icon32.png"
if not exist "%BUILD_DIR%\icons\icon48.png" set "missing_files=!missing_files! icons/icon48.png"
if not exist "%BUILD_DIR%\icons\icon128.png" set "missing_files=!missing_files! icons/icon128.png"

if not "!missing_files!"=="" (
    echo [ERROR] 缺少必要文件: !missing_files!
    pause
    exit /b 1
)

echo [SUCCESS] 所有必要文件验证通过

REM 创建ZIP包 (需要PowerShell)
echo [INFO] 创建ZIP安装包...
powershell -command "Compress-Archive -Path '%BUILD_DIR%\*' -DestinationPath '%DIST_DIR%\!PACKAGE_NAME!.zip' -Force"

if exist "%DIST_DIR%\!PACKAGE_NAME!.zip" (
    echo [SUCCESS] ZIP包创建成功: !PACKAGE_NAME!.zip
) else (
    echo [ERROR] ZIP包创建失败
    pause
    exit /b 1
)

REM 创建解压安装版本
echo [INFO] 创建解压安装版本...
set "UNZIP_DIR=%DIST_DIR%\!PACKAGE_NAME!-unzipped"
mkdir "!UNZIP_DIR!"
xcopy "%BUILD_DIR%\*" "!UNZIP_DIR!\" /e /i /q

echo [SUCCESS] 解压版本创建成功: !PACKAGE_NAME!-unzipped\

REM 生成安装说明
echo [INFO] 生成安装说明...
(
echo Chrome代理插件 v!VERSION! 安装说明
echo =====================================
echo.
echo 文件说明:
echo - !PACKAGE_NAME!.zip: Chrome插件安装包
echo.
echo 安装步骤:
echo 1. 打开Chrome浏览器
echo 2. 访问 chrome://extensions/
echo 3. 开启"开发者模式"（右上角开关）
echo 4. 点击"加载已解压的扩展程序"
echo 5. 选择解压后的插件文件夹
echo 6. 插件安装完成！
echo.
echo 使用方法:
echo 1. 点击浏览器工具栏中的插件图标
echo 2. 添加代理规则：
echo    - 规则名称: 自定义名称
echo    - 拦截域名: 例如 api.example.com
echo    - 拦截路径: 例如 /api/v1 （可选）
echo    - 目标代理域名: 例如 proxy.myserver.com
echo 3. 启用规则并开始使用
echo.
echo 注意事项:
echo - 域名和路径至少需要填写一个
echo - 规则按添加顺序执行
echo - 可随时启用/禁用规则
echo - 配置自动保存到Chrome存储
echo.
echo 技术支持:
echo - 插件版本: !VERSION!
echo - 构建时间: %date% %time%
echo - 兼容性: Chrome Manifest V3
echo.
echo 更多帮助请查看插件内的帮助说明。
) > "%DIST_DIR%\安装说明.txt"

REM 显示构建结果
echo.
echo ================================
echo [SUCCESS] Chrome代理插件打包完成！
echo ================================
echo [INFO] 输出目录: %DIST_DIR%
echo [INFO] 安装包: !PACKAGE_NAME!.zip
echo [INFO] 解压版: !PACKAGE_NAME!-unzipped\
echo.
echo [INFO] 快速安装:
echo [INFO] 1. 解压 !PACKAGE_NAME!.zip
echo [INFO] 2. Chrome扩展页面加载解压文件夹
echo.
echo [INFO] 或直接使用解压版:
echo [INFO] Chrome扩展页面加载 !PACKAGE_NAME!-unzipped\ 目录

REM 清理构建目录
echo [INFO] 清理临时文件...
rmdir /s /q "%BUILD_DIR%"

echo [SUCCESS] 打包完成！
echo.
pause