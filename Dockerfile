# ===== 构建阶段：pnpm 安装依赖并产出静态资源 =====
ARG NODE_IMAGE=node:22-alpine
ARG NGINX_IMAGE=nginx:1.27-alpine

FROM ${NODE_IMAGE} AS builder

# 可通过 --build-arg 覆盖：NPM_REGISTRY 走国内镜像加速；BUILD_COMMAND
# 选择构建模式（build=production / build:test / build:pre / build:prod）
ARG NPM_REGISTRY=https://registry.npmmirror.com
ARG PNPM_VERSION=12.4.2
ARG BUILD_COMMAND=build

WORKDIR /app
ENV PNPM_HOME=/pnpm \
    PATH="/pnpm:$PATH" \
    NODE_ENV=development \
    # Vite 构建大型依赖树内存占用高，默认 ~2GB 堆上限会 OOM
    NODE_OPTIONS="--max-old-space-size=4096"

RUN npm install -g "pnpm@${PNPM_VERSION}" \
    && pnpm config set registry "${NPM_REGISTRY}"

# 先只拷贝依赖清单，利用 Docker 层缓存：源码改动不重新安装依赖
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 再拷贝源码并构建（.dockerignore 已排除 node_modules / dist / .git 等）
COPY . .
RUN pnpm run "${BUILD_COMMAND}"

# ===== 运行阶段：Nginx 托管静态资源并反代后端 =====
FROM ${NGINX_IMAGE} AS runtime

# 构建产物（index.html / excel-preview.html / assets）
COPY --from=builder /app/dist /usr/share/nginx/html

# Nginx 官方镜像自带模板机制：/etc/nginx/templates/*.template 在容器启动时
# 经 envsubst（仅替换已定义的环境变量）后写入 /etc/nginx/conf.d/，
# default.conf.template 会覆盖镜像内置的 default.conf
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template

# Nginx 反代目标：compose 网络内的后端服务名:端口（可被 compose 环境覆盖）
ENV BACKEND_UPSTREAM=backend:8000

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1/healthz"]

CMD ["nginx", "-g", "daemon off;"]
