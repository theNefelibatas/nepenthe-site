---
title: '从零搭建多站点 Web 部署架构（Traefik + Docker）'
description: '用一台云服务器配合 Traefik 与 Docker Compose，把多个域名和站点收口到同一入口并自动配置 HTTPS，文末以 Astro 静态站为例演示接入。'
pubDate: '2026-01-29'
updatedDate: '2026-12-29'
category: Tech
topic: Web
tags: [Traefik, Docker]
draft: false
---

一台云服务器往往不止托管一个站点。如果每个服务各自监听端口、单独维护证书，很快就会变得杂乱。下面用 Traefik 做统一网关、Docker Compose 管理各个服务栈，让所有站点共享 `80`/`443` 入口并自动签发 HTTPS 证书，文末以一个 Astro 静态博客为例演示接入。

## 准备

- 域名（任意注册商）
- 具备公网 IP 的云服务器（放行 `80` / `443`）
- 已安装 Docker 与 Docker Compose V2

Ubuntu 示例：

```bash
sudo apt update
sudo apt install docker.io docker-compose-v2
```

DNS 解析（A 记录）：

- 记录类型：`A`
- 主机记录：`@` / `www` / 子域名
- 记录值：服务器 IPv4

下文的 `a.com`、`www.a.com`、`blog.b.com` 和邮箱都要替换成自己的。申请同一张证书时，Let's Encrypt 需要验证其中的每个域名。比如根域名用 A 记录，`www` 可以用 CNAME 指向根域名。如果还配了 AAAA 记录，也要确认对应的 IPv6 地址能访问网关。

## 架构

- 入口层（Gateway / Reverse Proxy）：Traefik，唯一对外暴露 `80` / `443` 的容器，负责 HTTPS、证书续期与按域名/路径路由。
- 业务层：各服务只接入共享内网 `edge`，不对外映射 `ports`（减少暴露面，也避开 Docker 直接写 iptables 绕过 `ufw` 防火墙的坑）。
- 可选共享基础设施：MySQL、Redis 等尽量按需单独建网并隔离权限。

目录组织：

- `gateway/`：入口层（Traefik）
- `stacks/<srv>/`：每个服务栈维护自己的 `docker-compose.yml`

```
/opt/stack
├── gateway
│   ├── docker-compose.yml
│   └── traefik
│       └── acme.json
└── stacks
    ├── static-a
    │   ├── docker-compose.yml
    │   └── html
    │       └── index.html
    ├── blog-b
    │   └── docker-compose.yml
    └── ...
```

## 网关（Traefik）

选择 Traefik 做网关，主要是看中它可以通过 Docker label 自描述路由规则：

- 对外占用 `80` 和 `443` 端口作为唯一入口
- 自动向 Let's Encrypt 申请并续期证书
- 自动发现新接入的 Docker 服务，不用来回改集中式反向代理配置
- 在入口层统一把 HTTP 重定向到 HTTPS，各个业务站就不用重复声明跳转规则。这个配置也[兼容 ACME 的 HTTP-01 验证](https://doc.traefik.io/traefik/reference/install-configuration/tls/certificate-resolvers/acme/#httpchallenge)。

准备证书存储文件：

```bash
sudo mkdir -p /opt/stack/gateway/traefik
sudo touch /opt/stack/gateway/traefik/acme.json
sudo chmod 600 /opt/stack/gateway/traefik/acme.json
```

`acme.json` 里有账户和证书私钥。如果用 Git 管理这些配置，在仓库根目录的 `.gitignore` 中加入 `**/acme.json`。更新网关时保留已有文件。

```yaml
# /opt/stack/gateway/docker-compose.yml
services:
  traefik:
    image: traefik:v3.8
    container_name: traefik
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    command:
      - "--log.level=INFO"

      # 从 Docker labels 自动发现路由
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"

      # entrypoints：80 统一跳转 443
      - "--entrypoints.web.address=:80"
      - "--entrypoints.web.http.redirections.entrypoint.to=websecure"
      - "--entrypoints.web.http.redirections.entrypoint.scheme=https"
      - "--entrypoints.web.http.redirections.entrypoint.permanent=true"
      - "--entrypoints.websecure.address=:443"

      # Let's Encrypt (HTTP-01 challenge 走 80)
      - "--certificatesresolvers.le.acme.email=you@example.com"
      - "--certificatesresolvers.le.acme.storage=/acme/acme.json"
      - "--certificatesresolvers.le.acme.httpchallenge=true"
      - "--certificatesresolvers.le.acme.httpchallenge.entrypoint=web"

      - "--api.dashboard=false"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - ./traefik:/acme
    networks:
      - edge

networks:
  edge:
    name: edge
```

这里的 `:ro` 只限制文件系统挂载，容器仍能通过 socket 向 Docker 守护进程发出写请求。不要给业务容器挂载这个 socket。需要细分权限时可以参考 [Traefik 的 Docker API 访问说明](https://doc.traefik.io/traefik/reference/install-configuration/providers/docker/#docker-api-access)。

## 添加服务栈

HTTP 跳转已经在网关层统一处理，下游服务只需要声明 HTTPS 路由即可。迁移已有站点时，先更新网关并验证跳转，再移除各站原有的 HTTP 路由和跳转中间件。

静态站（`a.com`）：

```html
<!-- /opt/stack/stacks/static-a/html/index.html -->
<!doctype html>
<html>
  <head><meta charset="utf-8"><title>a.com ok</title></head>
  <body>
    <h1>a.com static OK (https)</h1>
    <p>This is a test static site behind Traefik + Let's Encrypt.</p>
  </body>
</html>
```

```yaml
# /opt/stack/stacks/static-a/docker-compose.yml
services:
  static_a:
    image: nginx:1.30-alpine
    container_name: static_a
    restart: unless-stopped
    volumes:
      - ./html:/usr/share/nginx/html:ro
    networks:
      - edge
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.a_com.rule=Host(`a.com`) || Host(`www.a.com`)"
      - "traefik.http.routers.a_com.entrypoints=websecure"
      - "traefik.http.routers.a_com.tls.certresolver=le"
      - "traefik.http.services.a_com.loadbalancer.server.port=80"

networks:
  edge:
    external: true
    name: edge
```

占位服务（`blog.b.com`），先用 Nginx 的默认页验证路由，后面换成博客镜像：

```yaml
# /opt/stack/stacks/blog-b/docker-compose.yml
services:
  blog_b:
    image: nginx:1.30-alpine
    container_name: blog_b
    restart: unless-stopped
    networks:
      - edge
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.blog_b.rule=Host(`blog.b.com`)"
      - "traefik.http.routers.blog_b.entrypoints=websecure"
      - "traefik.http.routers.blog_b.tls.certresolver=le"
      - "traefik.http.services.blog_b.loadbalancer.server.port=80"

networks:
  edge:
    external: true
    name: edge
```

启动顺序：

```bash
# 网关先创建 edge，后两个服务栈会直接使用这个网络
cd /opt/stack/gateway && sudo docker compose up -d

# 静态站
cd /opt/stack/stacks/static-a && sudo docker compose up -d

# 占位服务
cd /opt/stack/stacks/blog-b && sudo docker compose up -d

# 查看状态
sudo docker ps
```

## 验证与排错

```bash
# 查看证书签发和路由加载情况
cd /opt/stack/gateway && sudo docker compose logs --tail=80 traefik

# GET 应返回 301，检查 Location 是否保留了路径和查询参数
curl -sS -D - -o /dev/null 'http://a.com/post/?page=2'

# curl -I 发送 HEAD，Traefik 对它返回 308
curl -I http://a.com/
curl -I https://a.com
```

首次部署如果证书签发失败，优先检查三件事：

- `acme.json` 权限是否为 `600`，以及 Traefik 是否能读写该文件
- 云服务器安全组与本机防火墙是否同时放行了 `80` / `443`（HTTP-01 依赖 `80` 端口）
- `Host(...)` 中列出的每个域名是否都已解析到当前服务器公网 IP

## 接入博客（Astro）

选择 [Astro](https://astro.build) 构建静态博客，最小流程如下：

```bash
npm create astro@latest .
npm install   # 如向导未自动安装
npm run dev   # 启动本地服务，默认在 http://localhost:4321
```

下面假设使用 npm，项目里已有 `package-lock.json`。[`npm ci`](https://docs.npmjs.com/cli/v11/commands/npm-ci/) 会按锁文件安装依赖。先在项目根目录创建 `.dockerignore`，避免把本机的依赖、构建产物和环境配置复制进镜像。

```
node_modules
dist
.astro
.git
**/.env
**/.env.*
**/.npmrc
```

再创建 `Dockerfile`，用多阶段构建把静态产物交给 Nginx 托管：

```dockerfile
FROM node:26-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.30-alpine

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
```

镜像送到服务器有两种常见方式：

- **直接在服务器构建**。在服务器上的博客源码目录执行 `sudo docker build -t blog:v0.0.1 .`，把 `blog_b` 的 `image` 改成 `blog:v0.0.1`。
- **CI 构建并推送镜像仓库**。用 GitHub Actions 把镜像推送到 GHCR，把 `blog_b` 的 `image` 改成对应地址，例如 `ghcr.io/<owner>/blog:main`。私有镜像需要先在服务器上用执行 Compose 的账户登录 GHCR。

两种方式都只替换 `image` 这一行，保留前面的 `networks` 和 `labels`。使用 GHCR 时，先拉取镜像，成功后再更新服务。

```bash
cd /opt/stack/stacks/blog-b &&
sudo docker compose pull blog_b &&
sudo docker compose up -d --pull never blog_b
```

如果镜像就在服务器上构建，跳过拉取即可。

```bash
cd /opt/stack/stacks/blog-b && sudo docker compose up -d --pull never blog_b
```

不需要先删掉旧容器。[Compose 会在镜像或配置有变化时重建服务](https://docs.docker.com/reference/cli/docker/compose/up/)。这里只有一个博客容器，重建期间仍可能有短暂中断。
