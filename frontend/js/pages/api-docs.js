/* ------------------------------- 接口文档 ------------------------------- */
import { icon } from '../components.js';

const GROUPS = [
  {
    id: 'user',
    name: '用户',
    desc: '注册、登录、资料与账号状态',
    items: [
      ['POST', '/api/users/register', '注册，密码 MD5 落库，响应不回传密码'],
      ['POST', '/api/users/login', '登录，失败返回 1004，禁用返回 1005'],
      ['GET', '/api/users/{id}', '用户详情'],
      ['GET', '/api/users?pageNum&pageSize', '用户分页列表'],
      ['PUT', '/api/users/{id}/status?status', '启用 / 禁用（1 正常，0 禁用）'],
    ],
  },
  {
    id: 'product',
    name: '商品',
    desc: '分页检索、热销、详情与后台维护',
    items: [
      ['GET', '/api/products?pageNum&pageSize&keyword&shopId&status', '商品分页，支持关键字 / 店铺 / 状态'],
      ['GET', '/api/products/hot?limit', '热销榜，按销量倒序'],
      ['GET', '/api/products/{id}', '商品详情'],
      ['POST', '/api/products', '新增商品'],
      ['PUT', '/api/products/{id}', '更新商品（部分字段）'],
      ['PUT', '/api/products/{id}/status?status', '上架 / 下架（1 / 0）'],
      ['DELETE', '/api/products/{id}', '逻辑删除商品'],
    ],
  },
  {
    id: 'cart',
    name: '购物车',
    desc: '加购、联表列表、数量与勾选',
    items: [
      ['POST', '/api/cart?userId&productId&quantity', '加入购物车，同商品累加数量'],
      ['GET', '/api/cart/{userId}', '购物车列表，联表带商品名 / 单价 / 库存'],
      ['PUT', '/api/cart/{id}?quantity&checked', '修改数量或勾选状态'],
      ['DELETE', '/api/cart/{id}', '删除购物车项'],
    ],
  },
  {
    id: 'order',
    name: '订单',
    desc: '事务下单、状态机、支付与统计',
    items: [
      ['POST', '/api/orders', '提交订单，事务扣库存、核销券、清购物车'],
      ['GET', '/api/orders?userId&status&pageNum&pageSize', '我的订单分页'],
      ['GET', '/api/orders/{orderNo}', '订单详情（主单 + 明细 + 支付 + 物流）'],
      ['PUT', '/api/orders/{id}/pay?payType', '支付（1 支付宝 / 2 微信 / 3 余额）'],
      ['PUT', '/api/orders/{id}/ship?company&trackingNo', '发货并生成物流单'],
      ['PUT', '/api/orders/{id}/confirm', '确认收货，销量累加'],
      ['PUT', '/api/orders/{id}/cancel', '取消订单，回滚库存与优惠券'],
      ['GET', '/api/orders/stat/summary', '按状态分组统计笔数与金额'],
    ],
  },
  {
    id: 'review',
    name: '评价',
    desc: '已完成订单评价与审核',
    items: [
      ['POST', '/api/reviews', '发表评价，同一 orderItemId 只能一次'],
      ['GET', '/api/reviews/product/{productId}?pageNum&pageSize', '商品评价分页（仅审核通过）'],
      ['PUT', '/api/reviews/{id}/audit?status', '审核（1 通过 / 2 屏蔽）'],
    ],
  },
  {
    id: 'coupon',
    name: '优惠券',
    desc: '领券、我的券、管理端发券',
    items: [
      ['GET', '/api/coupons', '可领取的优惠券'],
      ['POST', '/api/coupons/{couponId}/receive?userId', '领取，每人每券限 1 张'],
      ['GET', '/api/coupons/user/{userId}', '我的优惠券（未使用 / 已使用 / 已过期）'],
      ['POST', '/api/coupons', '新增优惠券（管理端）'],
    ],
  },
];

const METHOD_CLASS = { GET: 'get', POST: 'post', PUT: 'put', DELETE: 'del' };

export async function render(root) {
  const total = GROUPS.reduce((sum, group) => sum + group.items.length, 0);

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>接口文档</span></nav>
        <h1>后端接口文档</h1>
        <p>依据实验八 <code>controller</code> 源码与 <code>api/mall-api.http</code> 整理，共 6 个模块、${total} 个接口。前端所有请求经 <code>/api</code> 代理到 8080。</p>
      </div>

      <section class="api-hero">
        <div>
          <div class="section-eyebrow">REST API · SPRING BOOT 2.7</div>
          <h2>统一响应，HTTP 恒 200</h2>
          <p>业务结果放在 <code>code</code> 字段，前端 <code>api.js</code> 统一解包并抛出 <code>ApiError</code>。</p>
        </div>
        <div class="api-stats">
          <div><strong>${total}</strong><span>接口</span></div>
          <div><strong>6</strong><span>Controller</span></div>
          <div><strong>11</strong><span>数据表</span></div>
        </div>
      </section>

      <div class="api-layout">
        <section class="panel">
          <div class="panel-title"><h2>响应结构</h2><span class="hint">所有接口一致</span></div>
          <pre class="code-block">{
  "code": 200,
  "message": "success",
  "data": { },
  "timestamp": 1766300000000
}</pre>
          <div class="api-codes">
            <span><b>200</b>成功</span><span><b>400</b>参数错误</span><span><b>404</b>资源不存在</span>
            <span><b>1001</b>库存不足</span><span><b>1002</b>状态不允许</span><span><b>1003</b>优惠券不可用</span>
            <span><b>1004</b>登录失败</span><span><b>1005</b>账号禁用</span>
          </div>
        </section>

        <section class="panel api-guide">
          <div class="panel-title"><h2>联调约定</h2></div>
          <ul>
            <li>${icon('check', 14)} 请求前缀统一 <code>/api</code>，由 <code>server.js</code> 反向代理，无跨域。</li>
            <li>${icon('check', 14)} 金额单位为元，保留两位小数；时间格式 <code>yyyy-MM-dd HH:mm:ss</code>。</li>
            <li>${icon('check', 14)} 订单只允许同一店铺商品一起结算，前端按店铺分组。</li>
            <li>${icon('check', 14)} 支付、发货、确认收货、取消均校验状态机，非法流转返回 1002。</li>
          </ul>
        </section>
      </div>

      ${GROUPS.map((group) => `
        <section class="panel api-group" id="api-${group.id}">
          <div class="panel-title">
            <h2>${group.name}</h2>
            <span class="hint">${group.desc} · ${group.items.length} 个接口</span>
          </div>
          <div class="api-table">
            ${group.items.map(([method, path, desc]) => `
              <div class="api-row">
                <span class="method ${METHOD_CLASS[method]}">${method}</span>
                <code>${path}</code>
                <span class="api-desc">${desc}</span>
              </div>`).join('')}
          </div>
        </section>`).join('')}

      <p class="api-foot">接口实测脚本见后端 <code>api/mall-api.http</code> 与 <code>docs/api-test.ps1</code>；本页数据仅用于展示，不发起请求。</p>
    </div>`;
}