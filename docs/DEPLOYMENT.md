# 在 Linux 上部署报告站

公网 HTTPS 由已有的 Nginx 终结。应用开两个套接字。只有回环地址提供设置、发现、付费操作和发布前检查。内网地址只提供已发布的双文档、导出、预览、静态资源和库内搜索。能连接内网端口的人也能直接阅读。不要将管理端转发到公网。

## 首次安装

用普通用户在部署机配置 Git 工作副本。需 Bash、Git、tar、flock、GNU coreutils、systemd 用户会话、npm、Node.js ≥ 24.12。不要以 root 运行。系统 Node 较旧时可单独安装新版，并将其可执行文件软链接为 `~/.local/share/tech-radar/runtime/bin/node`。脚本优先使用该路径。服务持续运行需要该账号有 linger，先执行 `loginctl show-user "$USER" -p Linger` 检查，需要时由有权限者执行 `loginctl enable-linger "$USER"`。

在 Linux 工作副本内执行以下命令。

```bash
umask 077
mkdir -p ~/.config/tech-radar ~/.local/share/tech-radar/.data
cp -n deploy/service.env.example ~/.config/tech-radar/service.env
# 按实际内网 IPv4、两个端口和 HTTPS 域名修改，站点挂在根路径
${EDITOR:-vi} ~/.config/tech-radar/service.env
# 可选。按本地运行文档填写服务端凭据
${EDITOR:-vi} ~/.local/share/tech-radar/.data/.env
./update.sh
```

端口和地址放在 service.env，使用模板中的简单 KEY=value 行。WEB_BASE_URL 保持默认，随 PORT 自动生成回环地址。密钥单独放在 .data/.env，权限 600。工作副本和发布目录均不含这些值。初装包含样例，自动付费调研与外发默认关闭。模板仅允许手动关键词检索。管理端可通过 SSH 隧道访问，使用和 PORT 相同的本地端口以通过 Host 校验。

```bash
ssh -N -L 127.0.0.1:4173:127.0.0.1:4173 USER@SERVER
# 浏览器打开 http://127.0.0.1:4173/discover
```

## 反向代理

将 [Nginx 模板](../deploy/nginx.conf.example) 复制到反代主机的站点目录，替换域名、证书和私钥路径、只读上游地址。确认 DNS、证书和 443 已覆盖该子域名。对正在使用的配置运行 nginx -t，只有通过后才 reload。在使用 uci.conf 的 OpenWrt 上执行 `nginx -t -c /etc/nginx/uci.conf && /etc/init.d/nginx reload`。不开放额外 WAN 端口。核对 HTTPS 根页面、版本链接的两份文档、复制链接和 /api/search，确认 /settings、/discover、/api/config、/api/discover 不可用。路由器和 DNS 独立管理，更新脚本不连接它们。

## 后续更新与恢复

只在部署机的 Git 工作副本中执行 `./update.sh`。有上游时先执行 git pull --ff-only，没有时部署已提交的 HEAD。无远端也可以在开发机用 `git bundle create release.bundle HEAD` 打包，再通过可信渠道传给部署用户。首次在 Linux 新目录中执行 `git init -b main && git fetch /path/to/release.bundle HEAD && git merge --ff-only FETCH_HEAD`。后续在工作副本执行 `./update.sh /path/to/release.bundle`，只允许快进。只接收可信代码。脚本本身升级时，本次已启动的 Bash 使用原有更新逻辑。

脚本使用用户锁，在 ~/.local/share/tech-radar/releases 中从已提交源码安装锁定的生产依赖，完成后原子替换 current，重启用户服务并检查两个端口。启动失败时恢复上一个代码目录和单元文件。回滚不会撤销配置、数据库迁移或 Git 工作副本的更新。变更存储格式前停服备份 .data，保留可用版本，旧 releases 由部署者按需清理。修改环境后重新执行脚本。查看状态与日志可用以下命令。

```bash
systemctl --user status tech-radar.service
journalctl --user -u tech-radar.service -n 50
readlink ~/.local/share/tech-radar/current
```
