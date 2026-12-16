# 毛毛成长计划（私人 PWA）

一款私人使用的个人成长计划管理应用：倒计时、每日任务时间轴、学习计时、宠物养成、统计。
纯前端实现（无构建步骤），数据保存在本机浏览器 localStorage，可离线使用。

## 文件结构
- `index.html` 页面外壳
- `styles.css` 手账式样式
- `app.js` 全部功能逻辑
- `manifest.webmanifest` PWA 安装清单
- `sw.js` 离线缓存（更新版本时改其中的 CACHE 名字）
- `icon-*.png`、`apple-touch-icon.png` 应用图标
- `mascot.png` 吉祥物图片（奶油黄配色版）

## 部署（任选其一，都是免费 HTTPS）
PWA 必须通过 HTTPS 打开才能安装到 iPhone 主屏幕。

1. **Netlify Drop**：打开 app.netlify.com/drop，把整个 `app` 文件夹拖进去，得到一个网址。
2. **Cloudflare Pages**：dash.cloudflare.com → Workers & Pages → 上传资产，选择 `app` 文件夹。
3. **GitHub Pages**：新建公开仓库，把文件传到仓库根目录，Settings → Pages 选择从 main 分支根目录发布。

## 安装到 iPhone 主屏幕
1. 用 Safari 打开部署好的网址。
2. 点底部「分享」按钮 →「添加到主屏幕」。
3. 之后从主屏幕图标打开，就是全屏独立应用，断网也能用。

## 数据与备份
- 数据只存在这台 iPhone 的浏览器里，不上传任何服务器。
- 在应用「统计 → 数据管理」可导出/导入 JSON 备份，换手机或清缓存前先导出。
- 注意：删除主屏幕图标或清理 Safari 网站数据可能清掉本地数据，请定期备份。

## 后续迭代
直接改 `app.js` / `styles.css` 后重新部署即可；记得同步修改 `sw.js` 里的 CACHE 版本号，
已安装的应用下次联网打开会自动更新。
