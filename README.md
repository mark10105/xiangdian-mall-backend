# 饷店电商系统 — 后端 + 前端

《软件体系结构》课程实验八~十配套工程：实验八搭数据库与后端，实验九做前端静态站点（已并入本仓库 `frontend/`），实验十补单元测试、集成测试、覆盖率与 Git 团队协作。
后端 Spring Boot 2.7.18 + MyBatis-Plus 3.5.3.2 + MySQL 8.0，11 张表 / 11 实体 / 11 Mapper / 6 Service / 6 Controller，34 个接口；测试 92 例（单元 72 + 集成 20）。

## 1. 目录说明

```
xiangdian-mall
├─ frontend/                   前端静态站点（实验九）：index.html + css/ + js/ + assets/，Node 静态服务器
├─ pom.xml                     依赖（web、mybatis-plus、mysql、lombok、validation）
├─ sql/init.sql                建库建表 + 全量测试数据 + 12 条常用 SQL（可直接整段执行）
├─ api/mall-api.http           IDEA HTTP Client 脚本，32+ 请求，带断言与变量回填
├─ docs/
│  ├─ api-test.ps1             34 个接口的顺序验证脚本
│  ├─ api-test-result.log      验证结果（状态码 + 响应体）
│  ├─ stock-test.log           下单事务回滚实测记录
│  ├─ boot.log / boot.err.log  启动日志
│  ├─ fig/                     E-R 图与结果图（er/db/tree/boot/api1/api2/tx）
│  └─ scripts/                 画图与报告生成脚本（make_er.py / make_figs*.py / build_report.py）
├─ src/main/java/com/xiangdian/mall
│  ├─ MallApplication.java
│  ├─ common/                  Result、ResultCode、BusinessException、GlobalExceptionHandler
│  ├─ config/                  MybatisPlusConfig（分页）、JacksonConfig（时间格式）
│  ├─ dto/                     LoginDTO、RegisterDTO、CreateOrderDTO、OrderDetailVO
│  ├─ entity/                  11 个实体（字段与表一一对应，状态值写成常量）
│  ├─ mapper/                  11 个 Mapper（3 个带 XML：Product / CartItem / Order）
│  ├─ service/ + impl/         6 组业务接口与实现（下单事务在 OrderServiceImpl）
│  └─ controller/              6 个 REST 控制器
└─ src/test/java/com/xiangdian/mall
   ├─ unit/                    单元测试 6 类 72 例（JUnit 5 + Mockito，不连库）
   └─ integration/             集成测试 4 类 20 例（@SpringBootTest + MockMvc + @ActiveProfiles("test")）
```

## 2. 运行步骤

1) 建库：用 MySQL 客户端执行 `sql/init.sql`（脚本开头会 `DROP DATABASE IF EXISTS xd_mall` 再重建，重复执行无副作用）。
2) 改配置：`src/main/resources/application.yml` 里的 `spring.datasource.username / password` 改成自己的账号密码（默认占位 root / 123456，端口 3306，库名 `xd_mall`）。
3) 启动：IDEA 直接运行 `MallApplication`，或命令行 `mvn spring-boot:run`，或 `mvn -DskipTests package` 后 `java -jar target/mall-backend-1.0.0.jar`。
4) 验证：`http://127.0.0.1:8080/api/products/hot` 能返回 3 条热销商品即启动成功；再打开 `api/mall-api.http` 逐个点击请求（或执行 `docs/api-test.ps1`）。
5) 前端：进入 `frontend/`，执行 `node server.js`（或双击「启动前端.bat」），浏览器打开 `http://localhost:5173`；该服务器同时把 `/api` 反向代理到 `127.0.0.1:8080`，因此不用改前端的请求地址、也不会有跨域问题。
6) 测试：`mvn -B test` 跑 92 例（约 31 s），`mvn test jacoco:report` 后看 `target/site/jacoco/index.html` 覆盖率，`mvn surefire-report:report` 出 HTML 测试报告。

## 3. 接口速查

| 模块 | 方法与路径 | 说明 |
| --- | --- | --- |
| 用户 | POST /api/users/register | 注册，密码 MD5 入库，响应不回传密码 |
| | POST /api/users/login | 登录，失败返回 1004 |
| | GET /api/users/{id} | 查询详情 |
| | PUT /api/users/{id}/status | 启用 / 禁用（0 禁用后下单返回 1005） |
| 商品 | GET /api/products | 分页 + 关键字 + 状态过滤，返回 total / pages |
| | GET /api/products/hot | 热销 Top N |
| | POST /api/products、PUT /api/products/{id} | 新增 / 改价改库存 |
| | PUT /api/products/{id}/status | 上下架 |
| | DELETE /api/products/{id} | 逻辑删除（status=0） |
| 购物车 | POST /api/cart | 加购，`(user_id, product_id)` 唯一键冲突则累加数量 |
| | GET /api/cart/{userId} | 列表，联表带商品名 / 价格 / 库存 |
| | PUT /api/cart/{id}?quantity= | 改数量，超库存返回 1001 |
| | DELETE /api/cart/{id} | 删除 |
| 订单 | POST /api/orders | 下单：校验 → 扣库存 → 算优惠 → 写主表 / 明细 → 生成支付流水 → 核销券 → 清购物车，全程 `@Transactional` |
| | GET /api/orders/{orderNo} | 详情聚合（订单 + 明细 + 支付 + 物流） |
| | PUT /api/orders/{id}/pay | 支付，重复支付返回 1002 |
| | PUT /api/orders/{id}/ship | 发货，生成物流单 |
| | PUT /api/orders/{id}/confirm | 确认收货，累加销量 |
| | PUT /api/orders/{id}/cancel | 取消待支付订单，回滚库存与优惠券 |
| | GET /api/orders/stat/summary | 按状态分组统计 |
| 评价 | POST /api/reviews | 评价（一条明细只能评一次，唯一键拦截） |
| | GET /api/reviews/product/{id} | 商品评价列表 |
| | PUT /api/reviews/{id}/audit | 审核（发布 / 隐藏） |
| 优惠券 | POST /api/coupons | 新建券模板（满减 / 折扣） |
| | POST /api/coupons/{couponId}/receive?userId= | 领取，库存原子递减 |
| | GET /api/coupons/user/{userId} | 我的券（未使用 / 已使用 / 已过期） |

统一响应：`{code, message, data, timestamp}`，业务成败只看 `code`，HTTP 状态恒为 200。
业务码：200 成功 / 400 参数 / 404 不存在 / 500 系统异常 / 1001 库存不足 / 1002 订单状态不允许 / 1003 优惠券不可用 / 1004 登录失败 / 1005 账号禁用。

## 4. 数据说明

`sql/init.sql` 内置测试数据共 57 行：用户 4、店铺 3、商品 6、购物车 4、订单 6（覆盖待支付 / 已支付 / 已发货 ×2 / 已完成 / 已取消）、订单明细 8、支付 6、物流 3、评价 3（已发布 + 已隐藏）、优惠券模板 3、用户券 4（未使用 / 已使用 / 已过期）。
其中「云南高山土蜂蜜」库存为 0，用于验证下单时的库存不足分支；默认账号密码统一为 `123456`（MD5 `e10adc3949ba59abbe56e057f20f883e`）。

## 5. 前端说明（frontend/，实验九）

纯静态站点，零构建、零框架依赖：`index.html` + `css/style.css` + `js/`（登录、商品列表、详情、购物车、下单、我的订单、优惠券等模块脚本）+ `assets/img/` 商品图。
页面全部通过 `fetch('/api/...')` 调用后端，由 `server.js`（Node 原生 http，无第三方依赖）同源代理，端口 5173 → 后端 8080。
`frontend/screenshots/` 保留实验九验收时的页面截图（登录、首页、商品、购物车、下单、订单、优惠券、评价等）。
