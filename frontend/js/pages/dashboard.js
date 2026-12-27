/* ------------------------------- 运营看板 ------------------------------- */
import { orderApi } from '../api.js';
import { money, moneyShort, escapeHtml, orderStatusText, toast } from '../store.js';
import { icon, errorBlock, loadingBlock } from '../components.js';

const STATUS_COLORS = {
  0: '#c79a3b',
  1: '#4d7aa8',
  2: '#d9542b',
  3: '#2f7d63',
  4: '#9a8f80',
  5: '#b8503f',
};

export async function render(root) {
  root.innerHTML = `<div class="container">${loadingBlock('正在汇总订单数据…')}</div>`;

  let rows = [];
  try {
    rows = await orderApi.stats();
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">${errorBlock(`统计数据加载失败：${error.message}`)}</div>`;
    return;
  }

  const normalized = [0, 1, 2, 3, 4, 5].map((status) => {
    const row = (rows || []).find((item) => Number(item.status) === status) || {};
    return {
      status,
      count: Number(row.orderCount ?? row.order_count ?? row.count ?? 0),
      amount: Number(row.totalAmount ?? row.total_amount ?? row.amount ?? 0),
    };
  });

  const totalOrders = normalized.reduce((sum, row) => sum + row.count, 0);
  const totalAmount = normalized.reduce((sum, row) => sum + row.amount, 0);
  const avg = totalOrders ? totalAmount / totalOrders : 0;
  const finished = normalized.find((row) => row.status === 3)?.count || 0;
  const completion = totalOrders ? (finished / totalOrders) * 100 : 0;
  const maxCount = Math.max(1, ...normalized.map((row) => row.count));

  let cursor = 0;
  const segments = normalized.filter((row) => row.count > 0).map((row) => {
    const start = totalOrders ? (cursor / totalOrders) * 360 : 0;
    cursor += row.count;
    const end = totalOrders ? (cursor / totalOrders) * 360 : 0;
    return `${STATUS_COLORS[row.status]} ${start}deg ${end}deg`;
  });
  const donutBackground = segments.length ? `conic-gradient(${segments.join(',')})` : 'var(--paper-deep)';

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>运营看板</span></nav>
        <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px">
          <div>
            <h1>订单运营看板</h1>
            <p>数据来自 <code style="font-size:12px;color:var(--green)">GET /api/orders/stat/summary</code>，按订单状态分组统计笔数与实付金额。</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" id="refresh-dashboard">${icon('refresh', 15)}刷新数据</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi">
          <span class="label">订单总数</span>
          <div class="value">${totalOrders}<small>笔</small></div>
          <div class="delta">全站演示订单</div>
          <span class="corner">${icon('package', 96, 1)}</span>
        </div>
        <div class="kpi">
          <span class="label">成交总额</span>
          <div class="value">¥${moneyShort(totalAmount)}</div>
          <div class="delta">按订单实付金额汇总</div>
          <span class="corner">${icon('coins', 96, 1)}</span>
        </div>
        <div class="kpi">
          <span class="label">客单价</span>
          <div class="value">¥${money(avg)}</div>
          <div class="delta">成交总额 ÷ 订单数</div>
          <span class="corner">${icon('chart', 96, 1)}</span>
        </div>
        <div class="kpi">
          <span class="label">订单完成率</span>
          <div class="value">${completion.toFixed(1)}<small>%</small></div>
          <div class="delta">已完成 ${finished} / ${totalOrders}</div>
          <span class="corner">${icon('check', 96, 1)}</span>
        </div>
      </div>

      <div class="chart-grid">
        <section class="chart-card">
          <h3>各状态订单量</h3>
          <p class="sub">柱高按订单笔数等比缩放，顶部数字为笔数</p>
          <div class="bar-chart" role="img" aria-label="各状态订单量柱状图">
            ${normalized.map((row) => `<div class="bar-col">
              <div class="bar" style="height:${Math.max(3, (row.count / maxCount) * 100)}%;background:linear-gradient(180deg, ${STATUS_COLORS[row.status]}, ${STATUS_COLORS[row.status]}aa)">
                <span>${row.count}</span>
              </div>
              <span class="cap">${orderStatusText(row.status)}</span>
            </div>`).join('')}
          </div>
          <p class="chart-note">共 ${totalOrders} 笔订单；待支付订单会占用库存，取消后自动回滚。</p>
        </section>

        <section class="chart-card">
          <h3>订单结构</h3>
          <p class="sub">各状态订单占比</p>
          <div class="donut-wrap">
            <div class="donut" style="background:${donutBackground}">
              <div class="donut-center"><strong>${totalOrders}</strong><span>订单总数</span></div>
            </div>
            <div class="legend">
              ${normalized.map((row) => `<div class="legend-item">
                <i style="background:${STATUS_COLORS[row.status]}"></i>
                <span>${orderStatusText(row.status)}</span>
                <span class="n">${row.count} 笔 · ¥${moneyShort(row.amount)}</span>
              </div>`).join('')}
            </div>
          </div>
        </section>
      </div>

      <section class="chart-card" style="margin-top:18px">
        <h3>状态明细</h3>
        <p class="sub">对应 SQL：select status, count(1), sum(pay_amount) from t_order group by status</p>
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>订单状态</th><th>笔数</th><th>实付金额</th><th>占比</th><th>说明</th></tr></thead>
            <tbody>
              ${normalized.map((row) => `<tr>
                <td><span class="status-badge status-${row.status}">${orderStatusText(row.status)}</span></td>
                <td class="num-cell">${row.count}</td>
                <td class="num-cell">¥${money(row.amount)}</td>
                <td>${totalOrders ? ((row.count / totalOrders) * 100).toFixed(1) : '0.0'}%</td>
                <td class="muted">${statusHint(row.status)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="chart-note">${icon('shield', 13)} 这是全站统计接口，不是当前用户的个人数据，适合放在运营后台。</p>
      </section>
    </div>`;

  root.querySelector('#refresh-dashboard').addEventListener('click', async () => {
    toast('正在刷新统计数据…', 'info', 1200);
    await render(root);
  });
}

function statusHint(status) {
  return {
    0: '等待买家付款',
    1: '已付款，等待发货',
    2: '已出库，运输中',
    3: '已签收，交易完成',
    4: '超时或主动取消',
    5: '售后退款完成',
  }[status] || '';
}