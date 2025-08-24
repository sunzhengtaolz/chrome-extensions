#!/bin/bash

# Chrome代理插件打包脚本
# 用于创建可离线安装的插件包

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 脚本目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
BUILD_DIR="$PROJECT_DIR/build"
DIST_DIR="$PROJECT_DIR/dist"

# 版本信息
VERSION=$(grep '"version"' "$PROJECT_DIR/manifest.json" | sed 's/.*"version": "\([^"]*\)".*/\1/')
PACKAGE_NAME="chrome-proxy-extension-v${VERSION}"

print_info "开始打包Chrome代理插件..."
print_info "插件版本: $VERSION"
print_info "项目目录: $PROJECT_DIR"

# 创建构建目录
print_info "创建构建目录..."
rm -rf "$BUILD_DIR"
rm -rf "$DIST_DIR"
mkdir -p "$BUILD_DIR"
mkdir -p "$DIST_DIR"

# 复制插件文件
print_info "复制插件文件..."
cp "$PROJECT_DIR/manifest.json" "$BUILD_DIR/"
cp "$PROJECT_DIR/background.js" "$BUILD_DIR/"
cp "$PROJECT_DIR/popup.html" "$BUILD_DIR/"
cp "$PROJECT_DIR/popup.css" "$BUILD_DIR/"
cp "$PROJECT_DIR/popup.js" "$BUILD_DIR/popup.js"
cp "$PROJECT_DIR/manage.html" "$BUILD_DIR/"
cp "$PROJECT_DIR/manage.css" "$BUILD_DIR/"
cp "$PROJECT_DIR/manage.js" "$BUILD_DIR/"

# 复制图标目录
print_info "复制图标文件..."
cp -r "$PROJECT_DIR/icons" "$BUILD_DIR/"

# 验证必要文件
print_info "验证必要文件..."
required_files=(
    "manifest.json"
    "background.js"
    "popup.html"
    "popup.css"
    "popup.js"
    "manage.html"
    "manage.css"
    "manage.js"
    "icons/icon16.png"
    "icons/icon32.png"
    "icons/icon48.png"
    "icons/icon128.png"
)

for file in "${required_files[@]}"; do
    if [[ ! -f "$BUILD_DIR/$file" ]]; then
        print_error "缺少必要文件: $file"
        exit 1
    fi
done

print_success "所有必要文件验证通过"

# 创建ZIP包
print_info "创建ZIP安装包..."
cd "$BUILD_DIR"
zip -r "$DIST_DIR/${PACKAGE_NAME}.zip" . -x "*.DS_Store" "*.git*" "node_modules/*" "*.log"

print_success "ZIP包创建成功: ${PACKAGE_NAME}.zip"

# 检查文件大小
zip_size=$(du -h "$DIST_DIR/${PACKAGE_NAME}.zip" | cut -f1)
print_info "安装包大小: $zip_size"

# 生成安装说明
print_info "生成安装说明..."
cat > "$DIST_DIR/安装说明.txt" << EOF
Chrome代理插件 v${VERSION} 安装说明
=====================================

文件说明:
- ${PACKAGE_NAME}.zip: Chrome插件安装包

安装步骤:
1. 打开Chrome浏览器
2. 访问 chrome://extensions/
3. 开启"开发者模式"（右上角开关）
4. 点击"加载已解压的扩展程序"
5. 选择解压后的插件文件夹
6. 插件安装完成！

使用方法:
1. 点击浏览器工具栏中的插件图标
2. 添加代理规则：
   - 规则名称: 自定义名称
   - 拦截域名: 例如 api.example.com
   - 拦截路径: 例如 /api/v1 (可选)
   - 目标代理域名: 例如 proxy.myserver.com
3. 启用规则并开始使用

注意事项:
- 域名和路径至少需要填写一个
- 规则按添加顺序执行
- 可随时启用/禁用规则
- 配置自动保存到Chrome存储

技术支持:
- 插件版本: ${VERSION}
- 构建时间: $(date)
- 兼容性: Chrome Manifest V3

更多帮助请查看插件内的帮助说明。
EOF

# 创建解压安装版本
print_info "创建解压安装版本..."
UNZIP_DIR="$DIST_DIR/${PACKAGE_NAME}-unzipped"
mkdir -p "$UNZIP_DIR"
cp -r "$BUILD_DIR"/* "$UNZIP_DIR/"

print_success "解压版本创建成功: ${PACKAGE_NAME}-unzipped/"

# 生成文件清单
print_info "生成文件清单..."
cat > "$DIST_DIR/文件清单.txt" << EOF
Chrome代理插件 v${VERSION} 文件清单
================================

ZIP安装包:
- ${PACKAGE_NAME}.zip (${zip_size})

解压安装目录:
- ${PACKAGE_NAME}-unzipped/

插件文件:
$(cd "$BUILD_DIR" && find . -type f | sort)

构建信息:
- 构建时间: $(date)
- 构建环境: $(uname -s) $(uname -r)
- 插件版本: ${VERSION}

MD5校验:
$(cd "$DIST_DIR" && md5sum "${PACKAGE_NAME}.zip" 2>/dev/null || md5 "${PACKAGE_NAME}.zip")
EOF

# 显示构建结果
print_success "================================"
print_success "Chrome代理插件打包完成！"
print_success "================================"
print_info "输出目录: $DIST_DIR"
print_info "安装包: ${PACKAGE_NAME}.zip"
print_info "解压版: ${PACKAGE_NAME}-unzipped/"
print_info "包大小: $zip_size"

echo ""
print_info "快速安装:"
print_info "1. 解压 ${PACKAGE_NAME}.zip"
print_info "2. Chrome扩展页面加载解压文件夹"
echo ""
print_info "或直接使用解压版:"
print_info "Chrome扩展页面加载 ${PACKAGE_NAME}-unzipped/ 目录"

# 清理构建目录
print_info "清理临时文件..."
rm -rf "$BUILD_DIR"

print_success "打包完成！"