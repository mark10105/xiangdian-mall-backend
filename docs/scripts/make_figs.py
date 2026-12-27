# -*- coding: utf-8 -*-
"""生成实验报告用的运行结果图：数据库表与数据、工程结构、接口测试、事务回滚、启动日志"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle
from matplotlib import font_manager as fm
import os

FZ = r"C:\Windows\Fonts\msyh.ttc"
FZB = r"C:\Windows\Fonts\msyhbd.ttc"
FZMONO = r"C:\Windows\Fonts\consola.ttf"

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(BASE, "..", "fig"))
DOCS = os.path.normpath(os.path.join(BASE, ".."))
os.makedirs(OUT, exist_ok=True)


def fp(size, bold=False, mono=False):
    """mono=True 时英文用 Consolas、中文回退到微软雅黑（字体回退需给族名列表）"""
    if mono:
        return fm.FontProperties(family=["Consolas", "Microsoft YaHei", "SimHei"], size=size)
    return fm.FontProperties(family=["Microsoft YaHei", "SimHei"], size=size, weight="bold" if bold else "normal")


def new_fig(w, h):
    fig = plt.figure(figsize=(w, h), dpi=200)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


# ---------------------------------------------------------------- 终端风格
def terminal(path, lines, title, fs=8.2, width=None, title_bar=True):
    cw = fs * 0.00905          # Consolas 字符宽度（英寸）/ 磅
    lh = fs * 0.0215
    w = width or (max(len(l) for l in lines) * cw + 0.9)
    h = len(lines) * lh + (0.78 if title_bar else 0.3)
    fig, ax = new_fig(w, h)
    ax.add_patch(Rectangle((0, 0), w, h, fc="#1e1e1e", ec="none"))
    if title_bar:
        ax.add_patch(Rectangle((0, h - 0.34), w, 0.34, fc="#323233", ec="none"))
        for i, c in enumerate(["#ff5f56", "#ffbd2e", "#27c93f"]):
            ax.add_patch(plt.Circle((0.18 + i * 0.2, h - 0.17), 0.045, color=c, zorder=3))
        ax.text(w / 2, h - 0.17, title, ha="center", va="center", color="#c8c8c8",
                fontproperties=fp(8.5, mono=True), zorder=3)
        top = h - 0.34
    else:
        top = h
    y = top - lh * 0.95
    for line in lines:
        color = "#d7d7d7"
        if line.startswith("PS ") or line.startswith("mysql>") or line.startswith("==>"):
            color = "#4ec9b0"
        if line.startswith("[") or line.startswith("#"):
            color = "#6a9fd8"
        if line.strip().startswith("RESPONSE") or '"code"' in line:
            color = "#ce9178"
        ax.text(0.22, y, line, ha="left", va="center", color=color,
                fontproperties=fp(fs, mono=True))
        y -= lh
    fig.savefig(os.path.join(OUT, path), facecolor="#1e1e1e")
    plt.close(fig)
    print("saved", path)


# ---------------------------------------------------------------- 表格面板
def grid_table(ax, x, top, headers, rows, widths, fs=8.2, row_h=0.26,
               aligns=None, zebra=True):
    n = len(headers)
    aligns = aligns or ["left"] * n
    total_w = sum(widths)
    # 表头
    ax.add_patch(Rectangle((x, top - row_h), total_w, row_h, fc="#dbe6f5", ec="#a9bcd4", lw=0.6))
    cx = x
    for i, htxt in enumerate(headers):
        ax.text(cx + 0.08, top - row_h / 2, htxt, ha="left", va="center",
                fontproperties=fp(fs, bold=True), color="#1f3864")
        cx += widths[i]
    y = top - row_h
    for r, row in enumerate(rows):
        y -= row_h
        if zebra and r % 2 == 1:
            ax.add_patch(Rectangle((x, y), total_w, row_h, fc="#f6f9fd", ec="none"))
        cx = x
        for i, cell in enumerate(row):
            if aligns[i] == "right":
                ax.text(cx + widths[i] - 0.08, y + row_h / 2, str(cell), ha="right", va="center",
                        fontproperties=fp(fs), color="#222222")
            else:
                ax.text(cx + 0.08, y + row_h / 2, str(cell), ha="left", va="center",
                        fontproperties=fp(fs), color="#222222")
            cx += widths[i]
    # 网格线
    ax.add_patch(Rectangle((x, y), total_w, top - y, fill=False, ec="#a9bcd4", lw=0.9))
    for i in range(1, n):
        ax.plot([x + sum(widths[:i])] * 2, [y, top], color="#c8d4e6", lw=0.5)
    for k in range(1, len(rows) + 1):
        yy = top - row_h * (k + 1)
        ax.plot([x, x + total_w], [yy, yy], color="#e2e9f3", lw=0.5)
    return y


def read_tsv(name):
    with open(os.path.join(DOCS, name), encoding="utf-8-sig") as f:
        rows = [l.rstrip("\r\n").split("\t") for l in f if l.strip()]
    return rows


def db_figure():
    desc = read_tsv("desc_order.tsv")
    orders = read_tsv("orders.tsv")
    products = read_tsv("products.tsv")
    stat = read_tsv("stat.tsv")

    W, H = 9.6, 14.0
    fig, ax = new_fig(W, H)
    ax.add_patch(Rectangle((0, 0), W, H, fc="#ffffff", ec="none"))

    y = H - 0.45
    ax.text(0.4, y, "数据库 xd_mall —— 表结构与初始化数据（MySQL 8.0 实际执行结果）",
            ha="left", va="center", fontproperties=fp(12, bold=True), color="#1f3864")
    y -= 0.42

    # 1. desc t_order
    ax.text(0.4, y, "mysql> desc t_order;", ha="left", va="center",
            fontproperties=fp(9, mono=True), color="#2f5597")
    y -= 0.18
    widths = [1.15, 1.55, 0.5, 0.55, 1.35, 1.75]
    y = grid_table(ax, 0.4, y, desc[0], desc[1:], widths, fs=8.0,
                   aligns=["left", "left", "center", "center", "left", "left"])
    y -= 0.38

    # 2. 订单表数据
    ax.text(0.4, y, "mysql> select id,order_no,user_id,shop_id,total_amount,discount_amount,pay_amount,status,create_time from t_order;",
            ha="left", va="center", fontproperties=fp(8.4, mono=True), color="#2f5597")
    y -= 0.18
    widths = [0.45, 1.95, 0.72, 0.72, 1.05, 1.2, 0.95, 0.62, 1.65]
    rows = [[r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]] for r in orders[1:]]
    y = grid_table(ax, 0.4, y, orders[0], rows, widths, fs=7.6,
                   aligns=["right", "left", "right", "right", "right", "right", "right", "center", "left"])
    y -= 0.42

    # 3. 商品表
    ax.text(0.4, y, "mysql> select id,product_name,price,stock,sales,status from t_product;",
            ha="left", va="center", fontproperties=fp(8.4, mono=True), color="#2f5597")
    y -= 0.18
    widths = [0.45, 2.35, 0.85, 0.7, 0.7, 0.7]
    y = grid_table(ax, 0.4, y, products[0], products[1:], widths, fs=7.8,
                   aligns=["right", "left", "right", "right", "right", "center"])
    y -= 0.42

    # 4. 状态分布
    ax.text(0.4, y, "mysql> select 状态, count(*) 笔数, sum(pay_amount) 金额 from t_order group by status;",
            ha="left", va="center", fontproperties=fp(8.4, mono=True), color="#2f5597")
    y -= 0.18
    widths = [1.5, 1.0, 1.6]
    y = grid_table(ax, 0.4, y, ["订单状态", "笔数", "实付金额合计"], stat[1:], widths, fs=8.0,
                   aligns=["left", "right", "right"])

    ax.text(0.4, 0.35, "注：status 0-待支付 1-已支付 2-已发货 3-已完成 4-已取消 5-已退款，初始化脚本覆盖全部主要业务状态。",
            ha="left", va="center", fontproperties=fp(8.4), color="#666666")
    fig.savefig(os.path.join(OUT, "db.png"), facecolor="white", bbox_inches="tight", pad_inches=0.12)
    plt.close(fig)
    print("saved db.png")


# ---------------------------------------------------------------- HTTP 客户端面板
def api_figure(exchanges):
    W = 8.9
    fs = 7.6
    cw = fs * 0.0072
    blocks = []
    for ex in exchanges:
        body_lines = ex["body"]
        blocks.append(ex)
    body_total = sum(len(e["body"]) for e in blocks)
    H = 0.9 + 0.36 * len(blocks) + body_total * 0.175 + 0.55 * len(blocks)
    fig, ax = new_fig(W, H)
    ax.add_patch(Rectangle((0, 0), W, H, fc="#ffffff", ec="none"))
    ax.add_patch(Rectangle((0, 0), W, H, fill=False, ec="#d0d7de", lw=1.2))

    y = H - 0.35
    ax.text(0.3, y, "IntelliJ IDEA HTTP Client —— 接口联调结果", ha="left", va="center",
            fontproperties=fp(10.5, bold=True), color="#1f3864")
    y -= 0.42

    method_color = {"GET": "#0b7285", "POST": "#2b8a3e", "PUT": "#e8590c", "DELETE": "#c92a2a"}
    for ex in blocks:
        # 分隔线
        ax.plot([0.25, W - 0.25], [y + 0.12, y + 0.12], color="#e5e9ee", lw=0.8)
        # 方法徽标
        ax.add_patch(FancyBboxPatch((0.3, y - 0.2), 0.62, 0.24, boxstyle="round,pad=0.02,rounding_size=0.05",
                                    fc=method_color[ex["method"]], ec="none"))
        ax.text(0.61, y - 0.08, ex["method"], ha="center", va="center", color="white",
                fontproperties=fp(7.6, bold=True))
        ax.text(1.02, y - 0.08, ex["url"], ha="left", va="center",
                fontproperties=fp(7.8, mono=True), color="#1b1b1b")
        ax.text(W - 0.3, y - 0.08, ex["status"], ha="right", va="center",
                fontproperties=fp(7.8, bold=True), color="#2b8a3e" if "200" in ex["status"] else "#c92a2a")
        y -= 0.36
        for line in ex["body"]:
            color = "#0b7285" if line.strip().startswith('"code"') or line.strip().startswith('"message"') else "#333333"
            indent = len(line) - len(line.lstrip())
            ax.text(0.45 + indent * cw * 0.95, y, line.strip(), ha="left", va="center",
                    fontproperties=fp(fs, mono=True), color=color)
            y -= 0.175
        y -= 0.16

    fig.savefig(os.path.join(OUT, "api.png"), facecolor="white", bbox_inches="tight", pad_inches=0.1)
    plt.close(fig)
    print("saved api.png")


if __name__ == "__main__":
    db_figure()

    # ---- 工程目录结构 ----
    tree = [
        "mall-backend",
        "├─ pom.xml                                   Spring Boot 2.7 + MyBatis-Plus 3.5 依赖",
        "├─ sql/init.sql                              11 张表建表语句 + 测试数据 + 常用 SQL",
        "├─ api/mall-api.http                         IDEA HTTP Client 接口测试脚本",
        "└─ src/main",
        "   ├─ java/com/xiangdian/mall",
        "   │  ├─ MallApplication.java                启动类（@MapperScan）",
        "   │  ├─ common/                             Result / ResultCode / 全局异常处理",
        "   │  ├─ config/                             MyBatis-Plus 分页、Jackson 时间格式",
        "   │  ├─ dto/                                CreateOrderDTO / LoginDTO / OrderDetailVO",
        "   │  ├─ controller/                         6 个 RESTful 控制器",
        "   │  │   ├─ UserController.java             /api/users",
        "   │  │   ├─ ProductController.java          /api/products",
        "   │  │   ├─ CartController.java             /api/cart",
        "   │  │   ├─ OrderController.java            /api/orders",
        "   │  │   ├─ ReviewController.java           /api/reviews",
        "   │  │   └─ CouponController.java           /api/coupons",
        "   │  ├─ service/                            业务接口 + impl 实现（含事务）",
        "   │  │   ├─ UserService.java / UserServiceImpl.java",
        "   │  │   ├─ ProductService.java / ProductServiceImpl.java",
        "   │  │   ├─ CartService.java / CartServiceImpl.java",
        "   │  │   ├─ OrderService.java / OrderServiceImpl.java      ← 下单事务",
        "   │  │   ├─ ReviewService.java / ReviewServiceImpl.java",
        "   │  │   └─ CouponService.java / CouponServiceImpl.java",
        "   │  ├─ mapper/                             11 个 Mapper 接口，继承 BaseMapper",
        "   │  │   ├─ ProductMapper.java              扣库存 / 归还库存 / 热销榜",
        "   │  │   ├─ CartItemMapper.java             购物车联表查询",
        "   │  │   ├─ CouponMapper.java               原子扣减剩余数量",
        "   │  │   └─ ……",
        "   │  └─ entity/                             11 个实体类，与表一一对应",
        "   │      ├─ User.java      Shop.java      Product.java",
        "   │      ├─ CartItem.java  Order.java     OrderItem.java",
        "   │      └─ Payment.java   Logistics.java Review.java   Coupon.java  UserCoupon.java",
        "   └─ resources",
        "      ├─ application.yml                      数据源、MyBatis-Plus、Jackson 配置",
        "      └─ mapper/                              XML SQL 映射",
        "         ├─ ProductMapper.xml                 update ... where stock >= #{quantity}",
        "         ├─ CartItemMapper.xml                购物车 + 商品联表",
        "         └─ OrderMapper.xml                   订单状态分组统计",
    ]
    tree = [l.replace("├─", "|--").replace("└─", "`--").replace("│", "|") for l in tree]
    terminal("tree.png", tree, "mall-backend — 分层代码结构", fs=7.4)
