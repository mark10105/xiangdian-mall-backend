# -*- coding: utf-8 -*-
"""生成接口联调图 api.png、事务回滚图 tx.png、启动日志图 boot.png（数据全部取自实测日志）"""
import json
import os
import re
import textwrap

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle

import make_figs as m

DOCS = getattr(m, "DOCS", os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(DOCS, "fig")


def parse_log(path):
    blocks, cur = [], None
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        if line.startswith("===== "):
            method, url = line[6:].split(" ", 1)
            cur = {"method": method, "url": url, "status": "", "json": None, "req": None}
            blocks.append(cur)
        elif cur is not None and line.startswith("BODY: "):
            cur["req"] = line[6:]
        elif cur is not None and line.startswith("STATUS: "):
            cur["status"] = line[8:]
        elif cur is not None and line.startswith("RESPONSE: "):
            cur["json"] = json.loads(line[10:])
    return blocks


def pick(d, keys):
    return {k: d.get(k) for k in keys if k in d}


def slim_create(resp):
    data = resp["data"]
    return {"code": resp["code"], "message": resp["message"], "data": {
        "order": pick(data["order"], ["id", "orderNo", "totalAmount", "discountAmount", "payAmount", "status"]),
        "items": [pick(i, ["productName", "productPrice", "quantity", "subtotal"]) for i in data["items"]],
        "payment": pick(data["payment"] or {}, ["paymentNo", "payAmount", "status"]),
        "logistics": data.get("logistics"),
    }}


def slim_detail(resp):
    data = resp["data"]
    return {"code": resp["code"], "message": resp["message"], "data": {
        "order": pick(data["order"], ["orderNo", "status", "createTime", "payTime"]),
        "items": [pick(i, ["productName", "quantity", "subtotal"]) for i in data["items"]],
        "payment": pick(data["payment"] or {}, ["paymentNo", "status", "payTime"]),
        "logistics": pick(data["logistics"] or {}, ["logisticsCompany", "trackingNo", "status"]),
    }}


def fix_decimals(text):
    """727.0 -> 727.00，保持金额两位小数"""
    out = []
    for ln in text.split("\n"):
        out.append(re.sub(r"(:\s*)(-?\d+\.\d+)(,?\s*)$", lambda m: m.group(1) + format(float(m.group(2)), ".2f") + m.group(3), ln))
    return "\n".join(out)


def api_figure(panels, note, fname="api.png", title="REST 接口联调结果 —— 实测响应报文"):
    W, fs, lh = 8.6, 8.0, 0.186
    H = 1.15 + sum(0.34 + len(p["body"]) * lh + 0.26 for p in panels)
    fig, ax = m.new_fig(W, H)
    ax.add_patch(Rectangle((0, 0), W, H, fc="#ffffff", ec="none"))
    ax.add_patch(Rectangle((0, 0), W, H, fill=False, ec="#d0d7de", lw=1.2))

    y = H - 0.36
    ax.text(0.3, y, title, ha="left", va="center",
            fontproperties=m.fp(10.5, bold=True), color="#1f3864")
    y -= 0.34
    ax.text(0.3, y, note, ha="left", va="center", fontproperties=m.fp(7.6), color="#8a6d3b")
    y -= 0.3

    colors = {"GET": "#0b7285", "POST": "#2b8a3e", "PUT": "#e8590c", "DELETE": "#c92a2a"}
    for p in panels:
        ax.plot([0.25, W - 0.25], [y + 0.16, y + 0.16], color="#e5e9ee", lw=0.8)
        ax.add_patch(FancyBboxPatch((0.3, y - 0.2), 0.62, 0.24, boxstyle="round,pad=0.02,rounding_size=0.05",
                                    fc=colors[p["method"]], ec="none"))
        ax.text(0.61, y - 0.08, p["method"], ha="center", va="center", color="white",
                fontproperties=m.fp(7.4, bold=True))
        ax.text(1.02, y - 0.08, p["url"], ha="left", va="center",
                fontproperties=m.fp(7.5, mono=True), color="#1b1b1b")
        ok = p["code"] == 200
        ax.text(W - 0.3, y - 0.08, p["status"], ha="right", va="center",
                fontproperties=m.fp(7.5, bold=True), color="#2b8a3e" if ok else "#c92a2a")
        y -= 0.38
        for line in p["body"]:
            txt = line.strip()
            teal = txt.startswith('"code"') or txt.startswith('"message"')
            ax.text(0.45 + (len(line) - len(line.lstrip())) * fs * 0.0072, y, txt, ha="left", va="center",
                    fontproperties=m.fp(fs, mono=True), color="#0b7285" if teal else "#333333")
            y -= lh
        y -= 0.24

    fig.savefig(os.path.join(OUT, fname), facecolor="white", bbox_inches="tight", pad_inches=0.1)
    plt.close(fig)
    print("saved", fname)


def api_panels():
    blocks = parse_log(os.path.join(DOCS, "api-test-result.log"))

    def find(pred):
        for b in blocks:
            if pred(b):
                return b
        raise SystemExit("未找到匹配的接口记录")

    create = find(lambda b: b["method"] == "POST" and b["url"].endswith("/api/orders")
                  and b["json"]["code"] == 200 and b["json"].get("data"))
    pay = find(lambda b: "/api/orders/7/pay" in b["url"] and b["json"]["code"] == 200)
    detail = find(lambda b: b["method"] == "GET" and "/api/orders/XD" in b["url"])
    stock = find(lambda b: b["json"]["code"] == 1001)

    rows = [(create, slim_create(create["json"])), (pay, pay["json"]),
            (detail, slim_detail(detail["json"])), (stock, stock["json"])]
    panels = []
    for b, body in rows:
        url = b["url"].replace("http://127.0.0.1:8080", "")
        panels.append({
            "method": b["method"],
            "url": url,
            "status": ("HTTP " + b["status"]) if b["json"]["code"] == 200 else ("HTTP " + b["status"] + " / code " + str(b["json"]["code"])),
            "code": b["json"]["code"],
            "body": fix_decimals(json.dumps(body, ensure_ascii=False, indent=2)).split("\n"),
        })
    return panels


def wrap(lines, width):
    out = []
    for ln in lines:
        if len(ln) <= width:
            out.append(ln)
        else:
            parts = textwrap.wrap(ln, width=width, subsequent_indent="    ",
                                  break_long_words=True, break_on_hyphens=False)
            out.extend(parts if parts else [ln])
    return out


def tx_figure():
    lines = [l.rstrip("\n") for l in open(os.path.join(DOCS, "stock-test.log"), encoding="utf-8")]
    m.terminal("tx.png", wrap(lines, 112), "下单事务 @Transactional —— 库存不足整体回滚实测", fs=7.6)


def boot_figure():
    raw = [l.rstrip("\n") for l in open(os.path.join(DOCS, "boot.log"), encoding="utf-8")]
    want = ("Starting MallApplication", "Running with Spring Boot", "Tomcat initialized",
            "Starting Servlet engine", "Root WebApplicationContext", "Registered plugin",
            "Tomcat started on port", "Started MallApplication", "饷店电商系统后端启动成功",
            "Initializing Spring DispatcherServlet")
    keep = [ln for ln in raw if any(k in ln for k in want)]
    keep = [ln.split("] ", 1)[-1] if " --- [" in ln else ln for ln in keep]   # 去掉线程信息，聚焦内容
    m.terminal("boot.png", wrap(keep, 104), "Spring Boot 2.7.18 启动日志 —— 端口 8080 / MyBatis-Plus 3.5.3.2", fs=7.4)


if __name__ == "__main__":
    ps = api_panels()
    api_figure(ps[:2],
               "注：请求由 api-test.ps1 按 HTTP/JSON 发起，内容与 api/mall-api.http 一致；返回体为服务端真实响应，HTTP 状态统一 200，业务结果由 code 表达。",
               "api1.png", "接口联调 1/2 —— 下单（事务扣库存）与支付")
    api_figure(ps[2:], "注：订单号 XD202612172010109578 由上一张图的下单请求生成，状态 3 表示已完成。",
               "api2.png", "接口联调 2/2 —— 订单详情聚合与库存异常")
    tx_figure()
    boot_figure()
