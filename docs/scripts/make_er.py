# -*- coding: utf-8 -*-
"""绘制饷店电商系统 E-R 图（实验八 图1）"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from matplotlib import font_manager as fm
from matplotlib.path import Path
import matplotlib.patches as mpatches
import os

FONT = r"C:\Windows\Fonts\msyh.ttc"
FONT_B = r"C:\Windows\Fonts\msyhbd.ttc"
f_attr = fm.FontProperties(fname=FONT, size=7.6)
f_key = fm.FontProperties(fname="C:\\Windows\\Fonts\\consola.ttf", size=7.0)
f_title = fm.FontProperties(fname=FONT_B, size=10.2)
f_table = fm.FontProperties(fname=FONT, size=6.8)
f_card = fm.FontProperties(fname=FONT_B, size=8.6)
f_legend = fm.FontProperties(fname=FONT, size=8.2)

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fig")
os.makedirs(OUT, exist_ok=True)

fig, ax = plt.subplots(figsize=(16, 10))
ax.set_xlim(0, 100)
ax.set_ylim(0, 100)
ax.axis("off")

BW = 17.0      # 盒宽
HH = 4.9       # 表头高
LH = 2.7       # 每个属性行高


def entity(x, y, name, table, attrs):
    h = HH + LH * len(attrs)
    ax.add_patch(FancyBboxPatch((x, y - h), BW, h,
                                boxstyle="round,pad=0,rounding_size=0.6",
                                lw=1.1, ec="#2f5597", fc="#f4f8fe", zorder=3))
    ax.add_patch(FancyBboxPatch((x, y - HH), BW, HH,
                                boxstyle="round,pad=0,rounding_size=0.6",
                                lw=0, fc="#2f5597", zorder=4))
    ax.add_patch(plt.Rectangle((x, y - HH), BW, 0.35, lw=0, fc="#2f5597", zorder=4))
    ax.text(x + BW / 2, y - 1.7, name, ha="center", va="center",
            color="white", fontproperties=f_title, zorder=5)
    ax.text(x + BW / 2, y - 3.7, table, ha="center", va="center",
            color="#c9d8ef", fontproperties=f_table, zorder=5)
    for i, (key, label) in enumerate(attrs):
        yy = y - HH - LH / 2 - LH * i
        if i % 2 == 0:
            ax.add_patch(plt.Rectangle((x + 0.15, yy - LH / 2), BW - 0.3, LH, lw=0, fc="#e9f0fa", zorder=3.5))
        kc = {"PK": "#b8860b", "FK": "#1f6fb2"}.get(key, "#8a8a8a")
        ax.text(x + 0.8, yy, key, ha="left", va="center", color=kc,
                fontproperties=f_key, zorder=6)
        ax.text(x + 3.1, yy, label, ha="left", va="center", color="#1a1a1a",
                fontproperties=f_attr, zorder=6)
    return {"x": x, "y": y, "w": BW, "h": h, "cx": x + BW / 2, "cy": y - h / 2,
            "b": y - h, "r": x + BW, "l": x}


def label(x, y, text):
    ax.text(x, y, text, ha="center", va="center", color="#c0392b",
            fontproperties=f_card, zorder=8,
            bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.92))


def _unit(p, q):
    dx, dy = q[0] - p[0], q[1] - p[1]
    d = (dx ** 2 + dy ** 2) ** 0.5 or 1.0
    return dx / d, dy / d


def _label_pos(p, q, dist=None, out=0.75):
    """端点处的标签位置：沿边方向偏移 dist，再沿法线偏移 out，避免压线或落进实体框"""
    ux, uy = _unit(p, q)
    d = ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** 0.5
    t = dist if dist is not None else min(2.6, d * 0.26) + 0.6
    return (p[0] + ux * t - uy * out, p[1] + uy * t + ux * out)


def edge(p1, p2, l1="", l2="", rad=0.0, dashed=False):
    ax.add_patch(mpatches.FancyArrowPatch(
        p1, p2, connectionstyle="arc3,rad=%.2f" % rad, arrowstyle="-", lw=1.0,
        color="#5b6b7f", zorder=2, linestyle=(0, (4, 2)) if dashed else "solid",
        shrinkA=1.5, shrinkB=1.5))
    d = ((p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2) ** 0.5
    dist, out = (1.3, 2.1) if d < 9 else (None, 0.8)
    if l1:
        label(*_label_pos(p1, p2, dist, out), l1)
    if l2:
        label(*_label_pos(p2, p1, dist, out), l2)


def poly(points, l1="", l2="", dashed=False):
    codes = [Path.MOVETO] + [Path.LINETO] * (len(points) - 1)
    ax.add_patch(mpatches.PathPatch(Path(points, codes), fill=False, lw=1.0, ec="#5b6b7f",
                                    zorder=2, linestyle=(0, (4, 2)) if dashed else "solid"))
    if l1:
        label(*_label_pos(points[0], points[1]), l1)
    if l2:
        label(*_label_pos(points[-1], points[-2]), l2)


# ============ 实体（列 A: 用户/店铺/商品/优惠券；B: 购物车/用户优惠券；C: 订单/明细；D: 支付/物流/评价）============
user = entity(3.5, 98, "用户 User", "t_user",
              [("PK", "id 用户ID"), ("", "username 登录名"), ("", "phone 手机号"),
               ("", "password 密码"), ("", "status 状态"), ("", "create_time 注册时间")])
shop = entity(3.5, 72, "店铺 Shop", "t_shop",
              [("PK", "id 店铺ID"), ("FK", "owner_id → 用户"), ("", "shop_name 店名"),
               ("", "rating 评分"), ("", "status 状态")])
product = entity(3.5, 46, "商品 Product", "t_product",
                 [("PK", "id 商品ID"), ("FK", "shop_id → 店铺"), ("", "product_name 名称"),
                  ("", "price 价格"), ("", "stock 库存"), ("", "status 上下架")])
coupon = entity(3.5, 20, "优惠券 Coupon", "t_coupon",
                [("PK", "id 券ID"), ("", "coupon_name 券名"), ("", "threshold 使用门槛"),
                 ("", "discount 优惠额"), ("", "remain_count 剩余量")])

cart = entity(26.5, 72, "购物车项 CartItem", "t_cart_item",
              [("PK", "id 主键"), ("FK", "user_id → 用户"), ("FK", "product_id → 商品"),
               ("", "quantity 数量"), ("", "checked 是否勾选")])
uc = entity(26.5, 20, "用户优惠券 UserCoupon", "t_user_coupon",
            [("PK", "id 主键"), ("FK", "user_id → 用户"), ("FK", "coupon_id → 优惠券"),
             ("FK", "order_id → 订单"), ("", "status 使用状态")])

order = entity(49.5, 98, "订单 Order", "t_order",
               [("PK", "id 订单ID"), ("", "order_no 订单号"), ("FK", "user_id → 用户"),
                ("FK", "shop_id → 店铺"), ("", "total_amount 商品总额"),
                ("", "discount_amount 优惠额"), ("", "pay_amount 实付"),
                ("", "status 订单状态")])
item = entity(49.5, 63.5, "订单明细 OrderItem", "t_order_item",
              [("PK", "id 明细ID"), ("FK", "order_id → 订单"), ("FK", "product_id → 商品"),
               ("", "product_price 单价快照"), ("", "quantity 数量"), ("", "subtotal 小计")])

payment = entity(72.5, 98, "支付 Payment", "t_payment",
                 [("PK", "id 支付ID"), ("FK", "order_id → 订单"), ("", "pay_type 支付方式"),
                  ("", "pay_amount 金额"), ("", "status 状态")])
logistics = entity(72.5, 72, "物流 Logistics", "t_logistics",
                   [("PK", "id 物流ID"), ("FK", "order_id → 订单"), ("", "company 物流公司"),
                    ("", "tracking_no 运单号"), ("", "status 状态")])
review = entity(72.5, 40, "评价 Review", "t_review",
                [("PK", "id 评价ID"), ("FK", "order_item_id → 明细"), ("FK", "user_id → 用户"),
                 ("FK", "product_id → 商品"), ("", "rating 评分"), ("", "status 状态")])

# ============ 关系 ============
# 用户 1 : N 店铺
edge((user["cx"] - 3, user["b"]), (shop["cx"] - 3, shop["y"]), "1", "N")
# 店铺 1 : N 商品
edge((shop["cx"] - 3, shop["b"]), (product["cx"] - 3, product["y"]), "1", "N")
# 用户 1 : N 订单（横穿中间空档）
edge((user["r"], 88), (order["l"], 88), "1", "N")
# 店铺 1 : N 订单
edge((shop["r"], 70), (order["l"], 82), "1", "N")
# 用户 1 : N 购物车项
edge((user["l"] + 4, user["b"]), (cart["l"] + 3, cart["y"]), "1", "N")
# 商品 1 : N 购物车项
edge((product["r"], 40), (cart["l"], 56), "1", "N")
# 订单 1 : N 明细
edge((order["cx"], order["b"]), (item["cx"], item["y"]), "1", "N")
# 商品 1 : N 明细（订单—商品 M:N 的拆解）
edge((product["r"], 33), (item["l"], 57), "1", "N")
# 订单 1 : 1 支付
edge((order["r"], 94), (payment["l"], 92), "1", "1")
# 订单 1 : 1 物流
edge((order["r"], 84), (logistics["l"], 66), "1", "1")
# 明细 1 : 1 评价
edge((item["r"], 50), (review["l"], 33), "1", "1")
# 优惠券 1 : N 用户优惠券
edge((coupon["r"], 8), (uc["l"], 8), "1", "N")
# 用户 1 : N 用户优惠券（沿列间空隙走折线）
poly([(user["l"] + 15.5, user["b"]), (23.6, 74), (23.6, 12), (uc["l"], 12)], "1", "N")
# 订单 1 : N 用户优惠券（核销关系，虚线）
edge((order["l"] + 0.4, order["b"]), (uc["cx"] + 4, uc["y"]), "1", "N", rad=-0.12, dashed=True)

# ============ 图例 ============
lx, ly = 72.5, 16
ax.add_patch(FancyBboxPatch((lx - 1.5, ly - 9.5), 26.5, 11.5, boxstyle="round,pad=0,rounding_size=0.6",
                            lw=0.8, ec="#b9c4d2", fc="#fbfcfe", zorder=2))
ax.text(lx, ly - 0.6, "图例", fontproperties=f_card, color="#2f5597", zorder=3)
ax.text(lx, ly - 3.0, "PK 主键        FK 外键", fontproperties=f_legend, color="#333333", zorder=3)
ax.text(lx, ly - 5.3, "1 : N 一对多      1 : 1 一对一", fontproperties=f_legend, color="#333333", zorder=3)
ax.text(lx, ly - 7.6, "M:N 关系经中间表拆解（订单明细 / 用户优惠券）", fontproperties=f_legend, color="#333333", zorder=3)

plt.tight_layout(pad=0.5)
out = os.path.join(OUT, "er.png")
plt.savefig(out, dpi=200, facecolor="white", bbox_inches="tight")
print("saved", out)
