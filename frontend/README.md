# 饷店 · 商城前端（实验九：前端页面实现与前后端联调）

软件体系结构课程实验九前端工程。基于实验八的 `mall-backend`（Spring Boot 2.7 + MyBatis-Plus + MySQL 8）实现，**不改动任何后端代码**，通过 Node 静态服务器把 `/api` 反向代理到 `127.0.0.1:8080`，从根源规避浏览器跨域。

- 技术栈：原生 HTML5 + CSS3 + ES Module（零构建、零 npm 依赖）
- 页面数量：10 个业务页面 + 登录 / 注册 + 接口文档，共 13 个路由
- 运行环境：Node.js ≥ 18、JDK 8/17、MySQL 8、Maven 3.6+

---

## 一、快速启动（3 步）

### 1. 初始化数据库

在实验八的 `mall-backend` 目录执行（会 **DROP 并重建** `xd_mall`）：

```bash
mysql -uroot -p123456 --default-character-set=utf8mb4 < sql/init.sql
```

### 2. 启动后端（8080）

IDEA 中运行 `MallApplication`，或命令行：

```bash
mvn spring-boot:run
```

看到 `Tomcat started on port(s): 8080` 即成功。浏览器访问
`http://127.0.0.1:8080/api/products/hot?limit=1` 应返回 `{"code":200,...}`。

> 数据库账号密码与 `src/main/resources/application.yml` 不一致时，改该文件，或启动时覆盖：
> `mvn spring-boot:run -Dspring-boot.run.arguments="--spring.datasource.password=你的密码"`

### 3. 启动前端（5173）

双击 `启动前端.bat`，或在本目录执行：

```bash
node server.js
```

打开 **http://localhost:5173**。控制台会显示后端连通状态：

```
  饷店前端已启动
  页面地址   http://localhost:5173
  接口代理   /api  ->  http://127.0.0.1:8080
  后端连接正常 ✓
```

演示账号（密码均为 `123456`）：

| 账号 | 昵称 | 说明 |
| --- | --- | --- |
| `zhangwei` | 张伟 | 有购物车、3 笔订单、优惠券，推荐主用 |
| `lina` | 李娜 | 有待支付订单，可演示支付 |
| `wangfang` | 王芳 | 已被禁用，登录返回业务码 `1005` |

---

## 二、前后端联调方式

```
浏览器 ──同源请求──> http://localhost:5173/api/... ──代理──> http://127.0.0.1:8080/api/...
```

`server.js` 只用 Node 内置模块：

- 静态托管本目录的 HTML/CSS/JS/图片；
- 将 `/api/*` 的 method、header、body 原样转发到 Spring Boot，响应原样回传；
- 后端未启动时返回 `502` 与可读提示，页面显示「无法连接后端服务」，不会白屏。

因此**无需**在后端加 `@CrossOrigin`，也无需配置 Nginx。

### 关键联调处理

| 后端约束 | 前端处理 |
| --- | --- |
| 统一响应 `{code,message,data,timestamp}`，HTTP 恒 200 | `js/api.js` 统一解包，`code !== 200` 抛 `ApiError`，页面统一 Toast / 错误块 |
| 同一订单只能同一店铺 | 购物车逐项查询商品详情补 `shopId`，按店铺分组；跨店勾选被阻止，并提示分开下单 |
| 购物车接口不返回 `shopId` | 商品详情接口补齐，`Promise.all` 并发查询 |
| 下单参数为 `cartItemIds` | 结算页只传勾选项 id，优惠券传 `userCouponId` |
| 优惠券每人限领 1 张、有门槛与有效期 | 领券按钮已领置灰；结算页按门槛过滤、自动选最优券 |
| 评价要求订单已完成且 `orderItemId` 唯一 | 订单详情仅在「已完成」显示评价按钮，提交后按钮变「已评价」 |
| `cover_img` 为 `/img/p1.png`，后端无静态图 | `store.imageUrl()` 映射到本地 `assets/img/p1.webp`，缺图用占位 SVG |

---

## 三、页面与接口对照

| # | 页面 | 路由 | 主要接口 |
| --- | --- | --- | --- |
| 1 | 首页 | `#/` | `GET /api/products/hot`、`GET /api/products`、`GET /api/coupons` |
| 2 | 全部商品 | `#/products` | `GET /api/products?pageNum=1&pageSize=200&status=1` |
| 3 | 商品详情 | `#/product/:id` | `GET /api/products/{id}`、`GET /api/reviews/product/{id}` |
| 4 | 购物车 | `#/cart` | `GET /api/cart/{userId}`、`PUT /api/cart/{id}`、`DELETE /api/cart/{id}`、`GET /api/products/{id}` |
| 5 | 确认订单 | `#/checkout` | `GET /api/coupons`、`GET /api/coupons/user/{userId}`、`POST /api/orders` |
| 6 | 我的订单 | `#/orders` | `GET /api/orders?userId&status&pageNum&pageSize`、支付/取消/确认 |
| 7 | 订单详情 | `#/order/:orderNo` | `GET /api/orders/{orderNo}`、`PUT /api/orders/{id}/pay|cancel|confirm` |
| 8 | 优惠券中心 | `#/coupons` | `GET /api/coupons`、`POST /api/coupons/{id}/receive?userId`、`GET /api/coupons/user/{userId}` |
| 9 | 个人中心 | `#/profile` | `GET /api/users/{id}`、`GET /api/orders`、`GET /api/coupons/user/{id}`、`GET /api/cart/{id}` |
| 10 | 运营看板 | `#/dashboard` | `GET /api/orders/stat/summary`、`GET /api/orders` |
| 11 | 登录 | `#/login` | `POST /api/users/login` |
| 12 | 注册 | `#/register` | `POST /api/users/register` + 自动登录 |
| 13 | 接口文档 | `#/api-docs` | 静态整理 6 个模块 / 31 个接口（依据 Controller 源码） |

### 功能要点

- **登录态**：用户信息存 `localStorage.xd_user`；`#/cart`、`#/checkout`、`#/orders`、`#/order/:orderNo`、`#/profile` 有路由守卫，未登录跳转登录页并带 `redirect` 回跳。
- **购物车**：按店铺分组、单店全选、数量步进、删除二次确认、角标实时更新（`refreshCartCount`）。
- **结算**：地址校验（手机号 `^1[3-9]\d{9}$`、地址 ≥ 5 字）、优惠券可用性判断、抵扣预估、金额汇总与后端 `payAmount` 一致（运费行标注「包邮（演示）」，后端不计运费）。
- **订单**：状态 Tab（全部/待支付/已支付/已发货/已完成/已取消）、分页、支付弹窗（支付宝/微信/余额）、取消、确认收货、再次购买。
- **评价**：星级 + 内容 + 匿名，提交后刷新评分分布。
- **优惠券**：领券中心 / 我的优惠券双 Tab，未使用/已使用/已过期筛选；折扣券（9 折）与满减券分别渲染。
- **看板**：KPI（订单总数、成交总额、客单价、完成率）、CSS 柱状图、`conic-gradient` 环形图、状态明细表，全部来自 `stat/summary` 与订单列表实时计算。

---

## 四、目录结构

```
mall-frontend/
├─ index.html                 站点骨架
├─ server.js                  Node 静态托管 + /api 反向代理（零依赖）
├─ package.json               npm start / npm run dev
├─ 启动前端.bat               Windows 一键启动
├─ css/style.css              设计系统（变量、组件、响应式）
├─ js/
│  ├─ api.js                  请求封装与 6 组接口
│  ├─ store.js                localStorage、格式化、Toast、Modal、图片映射
│  ├─ components.js           页头页脚、商品卡、分页、支付/评价弹窗、券卡
│  ├─ app.js                  Hash 路由、登录守卫、全局事件
│  └─ pages/                  13 个页面模块（含接口文档）
├─ assets/img/                p1~p6.webp、hero.webp、placeholder.svg
└─ screenshots/               联调运行截图（见实验报告）
```

### 设计说明

- **Hash 路由**：`#/products?q=耳机&sort=priceAsc` 刷新不 404，静态服务器无需 rewrite。
- **渲染隔离**：每次路由创建新的 `.route-view` 容器，异步返回晚于跳转时写入已卸载节点，不会串页。
- **视觉**：暖米纸底 `#f7f3ec`、陶土橙 `#d9542b`、深松绿 `#1f5d4c`；宋体标题 + 无衬线正文，券票据化设计，断点 1080 / 900 / 620。
- **商品列表**：因后端 `pageQuery` 不支持分类与排序参数，改为一次拉取在售商品（`pageSize=200`），前端完成筛选、排序、分页（9 条/页），URL 同步筛选条件。

---

## 五、常见问题

| 现象 | 原因与解决 |
| --- | --- |
| 页面提示「无法连接后端服务」/ 代理 502 | 后端未启动或不在 8080；先访问 `http://127.0.0.1:8080/api/products/hot?limit=1` |
| 后端启动报 `Access denied for user 'root'` | `application.yml` 的密码与本机 MySQL 不一致，改成自己的密码 |
| 后端启动报 `Unknown database 'xd_mall'` | 未导入 `sql/init.sql` |
| 登录提示「用户名或密码错误」 | 种子密码为 `123456`；若库被改过，重新导入 `init.sql` |
| 优惠券列表为空 | 种子券有效期为 2026-11 ~ 2027-02，系统时间需落在区间内，或自行调整 `t_coupon` 时间 |
| 端口 5173 被占用 | `set PORT=5174` 后 `node server.js`，或改 `server.js` 默认端口 |
| 图片 404 | 新增商品的 `cover_img` 需在 `store.js` 的 `IMAGE_ALIAS` 或 `assets/img` 中补充 |

---

## 六、实验九验收路径（建议按序演示）

1. 打开 `#/login`，用 `zhangwei / 123456` 登录 → 页头显示昵称与购物车角标。
2. 首页热销、优惠券、分类入口均来自接口；进入「全部商品」切换分类与价格排序。
3. 打开「无线蓝牙耳机 Pro」详情，查看评价、库存、加入购物车。
4. 购物车按店铺分组，调整数量、勾选，去结算。
5. 结算页选择「满 100 减 10」，确认实付金额，提交订单。
6. 支付弹窗选择「支付宝」→ 支付成功；在「我的订单」查看状态变为已支付。
7. 已完成订单可评价；优惠券页可领券并查看「我的优惠券」。
8. 运营看板查看订单状态统计与图表。

---

## 七、联调结果与运行截图

联调环境：Windows 11 + Node 22 + JDK 17 + Spring Boot 2.7.18 + MySQL 8.0，浏览器 1440×1000。
为避免覆盖本机已有数据库，联调使用**独立 MySQL 实例（端口 3307）**导入同一份 `sql/init.sql`，后端通过启动参数覆盖数据源；交付默认配置仍是 `3306 / root / 123456`。

自动化用例（Playwright + Edge）**32 步全部通过，控制台 0 报错、接口 0 个 4xx/5xx**，覆盖：

| 用例 | 结果 |
| --- | --- |
| 登录 / 注册并自动登录 / 禁用账号提示 | 通过（禁用账号返回 `1005`） |
| 首页热销、分类、优惠券渲染 | 通过（热销 4 个、券 3 张） |
| 商品列表、关键字搜索、价格排序、分页 | 通过（搜索「蜂蜜」命中 1 件；价格升序 49.9→299） |
| 商品详情、加入购物车、库存/下架禁用 | 通过 |
| 购物车按店铺分组、跨店勾选互斥、数量修改 | 通过（提示「同一订单只能结算同一店铺」） |
| 结算页地址校验、优惠券自动选优、下单 | 通过（1155 − 10 = 1145） |
| 收银台支付、订单状态流转到已支付 | 通过 |
| 订单列表 / 详情、支付流水、物流、取消待支付订单 | 通过（待支付 1 → 0） |
| 已完成订单「已评价」识别 | 通过（2 项已评价、1 项可评价） |
| 个人中心、运营看板 KPI 与图表 | 通过 |
| 桌面 / 移动端横向溢出检查 | 通过（0px） |

截图位于 `screenshots/`：

| 文件 | 内容 |
| --- | --- |
| `01-login.png` | 登录页（含后端连接状态、演示账号） |
| `02-home.png` / `02-home-full.png` | 首页首屏 / 整页 |
| `03-products.png` | 全部商品（分类、排序、分页） |
| `04-product-detail.png` | 商品详情（图集、价格、库存、评价入口） |
| `05-cart.png` | 购物车（按店铺分组、勾选、数量、汇总） |
| `06-checkout.png` / `06-checkout-full.png` | 确认订单（地址、优惠券、金额明细） |
| `07-order-success.png` | 下单成功 |
| `08-pay-modal.png` | 收银台弹窗 |
| `09-order-detail.png` | 订单详情（状态进度、支付信息、物流） |
| `10-orders.png` | 我的订单（状态 Tab） |
| `11-coupons.png` / `12-my-coupons.png` | 领券中心 / 我的优惠券 |
| `13-profile.png` | 个人中心 |
| `14-dashboard.png` | 运营看板（KPI、柱状图、环形图） |
| `15-register.png` | 注册页 |
| `16-login-disabled.png` | 禁用账号登录提示 |
| `17-mobile-home.png` ~ `19-mobile-cart.png` | 390px 移动端适配 |
| `20-api-docs.png` / `20-api-docs-full.png` | 后端接口文档页（31 个接口 / 状态码 / 联调约定） |
| `21-mobile-api-docs.png` | 接口文档移动端 |

`e2e-result.json` 为自动化执行记录，可直接作为实验报告的联调证据。