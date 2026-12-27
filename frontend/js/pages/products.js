/* ------------------------------- 商品列表 ------------------------------- */
import { productApi } from '../api.js';
import { updateQuery } from '../store.js';
import {
  productCard, skeletonGrid, emptyState, errorBlock, pagination,
} from '../components.js';

const PAGE_SIZE = 9;
const CATEGORIES = ['全部', '数码配件', '智能穿戴', '生鲜食品', '粮油副食'];

export async function render(root, ctx) {
  const keyword = (ctx.query.get('q') || '').trim();
  const category = CATEGORIES.includes(ctx.query.get('cat')) ? ctx.query.get('cat') : '全部';
  const sort = ['default', 'sales', 'priceAsc', 'priceDesc'].includes(ctx.query.get('sort'))
    ? ctx.query.get('sort') : 'default';
  const page = Math.max(1, Number(ctx.query.get('page') || 1));

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>全部好物</span></nav>
        <h1>全部好物</h1>
        <p>在售商品实时取自 <code style="font-size:12px;color:var(--green)">GET /api/products</code>，支持关键字、分类与价格排序；分页在前端完成，避免后端 pageQuery 不支持排序参数。</p>
      </div>
      <div class="products-layout">
        <aside class="filter-panel" aria-label="商品筛选">
          <div class="filter-group">
            <h3>商品分类</h3>
            <div class="filter-list" id="category-filter">
              ${CATEGORIES.map((name) => `<button class="filter-item ${name === category ? 'active' : ''}" type="button" data-cat="${name}">
                <span>${name}</span><span class="count" data-count="${name}">—</span>
              </button>`).join('')}
            </div>
          </div>
          <div class="filter-group">
            <h3>选购提示</h3>
            <p class="filter-note"><strong>同一订单只能结算同一店铺的商品</strong>，这是后端按店铺拆单的规则；购物车会自动按店铺分组。</p>
          </div>
          <div class="filter-group">
            <h3>服务保障</h3>
            <p class="filter-note">正品保障 · 48h 发货<br />7 天无理由退换<br />满 99 元包邮</p>
          </div>
        </aside>
        <section class="products-main">
          <div class="toolbar">
            <div class="result-count">找到 <strong id="result-count">—</strong> 件商品</div>
            <div class="sort-tabs" role="tablist" aria-label="排序方式">
              <button class="sort-tab ${sort === 'default' ? 'active' : ''}" type="button" data-sort="default">综合</button>
              <button class="sort-tab ${sort === 'sales' ? 'active' : ''}" type="button" data-sort="sales">销量</button>
              <button class="sort-tab ${sort === 'priceAsc' ? 'active' : ''}" type="button" data-sort="priceAsc">价格 ↑</button>
              <button class="sort-tab ${sort === 'priceDesc' ? 'active' : ''}" type="button" data-sort="priceDesc">价格 ↓</button>
            </div>
          </div>
          <div id="product-results">${skeletonGrid(6)}</div>
        </section>
      </div>
    </div>`;

  const results = root.querySelector('#product-results');
  const countNode = root.querySelector('#result-count');
  const searchState = { keyword, category, sort, page };
  let all = [];

  try {
    all = await productApi.all(1);
  } catch (error) {
    results.innerHTML = errorBlock(`商品加载失败：${error.message}`);
    return;
  }

  const counts = CATEGORIES.reduce((acc, name) => {
    acc[name] = name === '全部' ? all.length : all.filter((product) => product.category === name).length;
    return acc;
  }, {});
  root.querySelectorAll('[data-count]').forEach((node) => {
    node.textContent = String(counts[node.dataset.count] ?? 0);
  });

  const apply = () => {
    const term = searchState.keyword.toLowerCase();
    let list = all.filter((product) => {
      const matchCategory = searchState.category === '全部' || product.category === searchState.category;
      const matchKeyword = !term
        || String(product.productName || '').toLowerCase().includes(term)
        || String(product.category || '').toLowerCase().includes(term)
        || String(product.description || '').toLowerCase().includes(term);
      return matchCategory && matchKeyword;
    });
    if (searchState.sort === 'sales') list.sort((a, b) => Number(b.sales) - Number(a.sales));
    if (searchState.sort === 'priceAsc') list.sort((a, b) => Number(a.price) - Number(b.price));
    if (searchState.sort === 'priceDesc') list.sort((a, b) => Number(b.price) - Number(a.price));
    if (searchState.sort === 'default') list.sort((a, b) => Number(a.id) - Number(b.id));

    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (searchState.page > totalPages) searchState.page = totalPages;
    const start = (searchState.page - 1) * PAGE_SIZE;
    const pageItems = list.slice(start, start + PAGE_SIZE);

    countNode.textContent = String(list.length);
    results.innerHTML = pageItems.length
      ? `<div class="product-grid">${pageItems.map((product) => productCard(product)).join('')}</div>${pagination(searchState.page, totalPages, list.length)}`
      : emptyState({
        title: '没有找到匹配的商品',
        desc: '换个关键字或分类试试，也可以清空筛选查看全部。',
        actionLabel: '清空筛选',
        actionHref: '#/products',
      });

    results.querySelectorAll('[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        searchState.page = Number(button.dataset.page);
        syncUrl(searchState);
        apply();
        window.scrollTo({ top: 180, behavior: 'smooth' });
      });
    });
  };

  root.querySelectorAll('[data-cat]').forEach((button) => {
    button.addEventListener('click', () => {
      searchState.category = button.dataset.cat;
      searchState.page = 1;
      root.querySelectorAll('[data-cat]').forEach((node) => node.classList.toggle('active', node === button));
      syncUrl(searchState);
      apply();
    });
  });

  root.querySelectorAll('[data-sort]').forEach((button) => {
    button.addEventListener('click', () => {
      searchState.sort = button.dataset.sort;
      searchState.page = 1;
      root.querySelectorAll('[data-sort]').forEach((node) => node.classList.toggle('active', node === button));
      syncUrl(searchState);
      apply();
    });
  });

  apply();
}

function syncUrl(state) {
  updateQuery({
    q: state.keyword || '',
    cat: state.category === '全部' ? '' : state.category,
    sort: state.sort === 'default' ? '' : state.sort,
    page: state.page > 1 ? state.page : '',
  });
}