/* ------------------------------- 首页 ------------------------------- */
import { productApi, couponApi } from '../api.js';
import {
  escapeHtml, moneyShort, formatDateOnly, couponFace, isLoggedIn, getUser,
} from '../store.js';
import {
  icon, productCard, skeletonGrid, sectionHead, errorBlock,
} from '../components.js';

const CATEGORIES = [
  { name: '数码配件', desc: '耳机 · 充电 · 线材', icon: 'headphones', tint: 'green' },
  { name: '智能穿戴', desc: '手环 · 手表 · 健康', icon: 'watch', tint: 'brand' },
  { name: '生鲜食品', desc: '蛋品 · 时令 · 冷链', icon: 'food', tint: 'gold' },
  { name: '粮油副食', desc: '蜂蜜 · 粉条 · 干货', icon: 'grain', tint: 'blue' },
];

export async function render(root) {
  root.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="hero-eyebrow"><span class="dot"></span>产地直供 · 饷店优选</span>
          <h1>把产地的好，<br />直接<em>送到家</em>。</h1>
          <p class="hero-sub">数码配件、智能穿戴、生鲜食品、粮油副食，从工厂与田间直达餐桌。一件也发，48 小时内出库，全程物流可查。</p>
          <div class="hero-cta">
            <a class="btn btn-primary btn-lg" href="#/products">开始逛逛 ${icon('arrowRight', 16)}</a>
            <a class="btn btn-ghost btn-lg" href="#/coupons">先领券 ${icon('ticket', 16)}</a>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>4</strong><span>大商品品类</span></div>
            <div class="hero-stat"><strong id="stat-products">—</strong><span>款在售好物</span></div>
            <div class="hero-stat"><strong>48h</strong><span>承诺发货</span></div>
            <div class="hero-stat"><strong>7天</strong><span>无理由退换</span></div>
          </div>
        </div>
        <div class="hero-visual">
          <div class="hero-frame">
            <img src="assets/img/hero.webp" alt="饷店产地好物静物合集" fetchpriority="high" />
          </div>
          <div class="hero-stamp"><strong>饷</strong><span>产地直供</span></div>
          <div class="hero-float price">
            <div class="label">人气单品 / 今日好价</div>
            <div class="value">¥299<span style="font-size:12px;color:var(--muted);font-family:var(--sans)"> 起</span></div>
          </div>
          <div class="hero-float ship">
            <span class="ico">${icon('truck', 18)}</span>
            <div><strong>48h 内发货</strong><span>顺丰 / 中通 / 圆通</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="trust-strip">
      <div class="container trust-grid">
        <div class="trust-item"><span class="ico">${icon('leaf', 19)}</span><div><strong>产地直采</strong><span>减少中间环节</span></div></div>
        <div class="trust-item"><span class="ico">${icon('shield', 19)}</span><div><strong>正品保障</strong><span>每一件都可溯源</span></div></div>
        <div class="trust-item"><span class="ico">${icon('truck', 19)}</span><div><strong>极速发货</strong><span>48 小时内出库</span></div></div>
        <div class="trust-item"><span class="ico">${icon('chat', 19)}</span><div><strong>售后无忧</strong><span>7 天无理由退换</span></div></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead({ eyebrow: 'CATEGORIES', title: '按品类，慢慢挑', desc: '从日常数码到厨房粮油，四个品类覆盖生活里最常用的小物件。' })}
        <div class="cat-grid">
          ${CATEGORIES.map((category) => `
            <a class="cat-card" href="#/products?cat=${encodeURIComponent(category.name)}">
              <span class="ico">${icon(category.icon, 21)}</span>
              <h3>${category.name}</h3>
              <p>${category.desc}</p>
              <span class="arrow">${icon('arrowRight', 17)}</span>
            </a>`).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead({ eyebrow: 'BEST SELLERS', title: '本周热销榜', desc: '按累计销量排序，大家反复回购的几件好物。', moreHref: '#/products', moreLabel: '全部商品' })}
        <div id="hot-products">${skeletonGrid(4)}</div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead({ eyebrow: 'COUPONS', title: '先领券，再下单', desc: '满减券与折扣券可叠加活动价，结算时自动抵扣。', moreHref: '#/coupons', moreLabel: '进入领券中心' })}
        <div class="coupon-row" id="home-coupons">
          ${Array.from({ length: 3 }, () => '<div class="skeleton" style="height:132px;border-radius:16px"></div>').join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead({ eyebrow: 'HOW IT WORKS', title: '三步，收到好东西', desc: '从挑选到签收，每一步都可在订单里看到进度。' })}
        <div class="steps-grid">
          <div class="step-card"><div class="num">01</div><h3>挑好物，加入购物车</h3><p>支持按品类、关键字筛选，库存与价格实时来自后端商品表。</p></div>
          <div class="step-card"><div class="num">02</div><h3>填地址，用券下单</h3><p>同一店铺商品合并结算，优惠券由服务端校验门槛后抵扣。</p></div>
          <div class="step-card"><div class="num">03</div><h3>支付，等快递上门</h3><p>支付后订单状态流转，发货生成物流单，签收后可发表评价。</p></div>
        </div>
        <div class="promo">
          <div class="promo-copy">
            <h2>今天想买点什么？</h2>
          </div>
          <a class="btn btn-lg" href="#/products">去挑选 ${icon('arrowRight', 16)}</a>
        </div>
      </div>
    </section>`;

  await Promise.all([loadHot(root), loadCoupons(root), loadStats(root)]);
}

async function loadStats(root) {
  try {
    const all = await productApi.all(1);
    const node = root.querySelector('#stat-products');
    if (node) node.textContent = String(all.length);
  } catch (error) { /* 统计数字失败不影响页面 */ }
}

async function loadHot(root) {
  const box = root.querySelector('#hot-products');
  if (!box) return;
  try {
    const list = await productApi.hot(4);
    box.innerHTML = list && list.length
      ? `<div class="product-grid">${list.map((product) => productCard(product)).join('')}</div>`
      : '<div class="empty-state"><h3>暂无热销商品</h3><p>稍后再来看看吧。</p></div>';
  } catch (error) {
    box.innerHTML = errorBlock(`热销商品加载失败：${error.message}`);
  }
}

async function loadCoupons(root) {
  const box = root.querySelector('#home-coupons');
  if (!box) return;
  try {
    const list = await couponApi.available();
    if (!list || !list.length) {
      box.innerHTML = '<div class="panel" style="grid-column:1/-1">当前没有可领取的优惠券。</div>';
      return;
    }
    let mine = [];
    if (isLoggedIn()) {
      try { mine = await couponApi.mine(getUser().id); } catch (error) { mine = []; }
    }
    const claimedIds = new Set((mine || []).map((item) => Number(item.couponId)));
    box.innerHTML = list.slice(0, 3).map((coupon) => {
      const face = couponFace(coupon);
      const claimed = claimedIds.has(Number(coupon.id));
      return `<a class="ticket ${claimed ? 'claimed' : ''}" href="#/coupons">
        <div class="ticket-value">
          <span class="amount">${face.kind === 'discount' ? face.main : `<small>¥</small>${moneyShort(coupon.discountAmount)}`}</span>
          <span class="cond">${escapeHtml(face.sub)}</span>
        </div>
        <div class="ticket-body">
          <h4>${escapeHtml(coupon.couponName)}</h4>
          <div class="rule">有效期至 ${formatDateOnly(coupon.endTime)}</div>
          <div class="remain">剩余 ${coupon.remainCount} 张</div>
          <span class="link-btn" style="margin-top:4px">${claimed ? '已领取 · 去看看' : '去领取'} ${icon('arrowRight', 13)}</span>
        </div>
      </a>`;
    }).join('');
  } catch (error) {
    box.innerHTML = errorBlock(`优惠券加载失败：${error.message}`);
  }
}