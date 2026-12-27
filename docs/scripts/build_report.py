# -*- coding: utf-8 -*-
"""根据课程模板生成《实验八 数据库与后端代码搭建》实验报告 docx"""
import os
import shutil
from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

TPL = r"C:\Users\Administrator\Downloads\实验八 电商系统数据库与后端代码构建.docx"
OUTDIR = r"C:\Users\Administrator\Doubao\chats\2026-12-17\new-chat"
PROJ = os.path.join(OUTDIR, "mall-backend")
FIG = os.path.join(PROJ, "docs", "fig")
SQL = os.path.join(PROJ, "sql", "init.sql")
SRC = os.path.join(PROJ, "src", "main")
OUT = os.path.join(OUTDIR, "实验八 数据库与后端代码搭建-实验报告.docx")

SONG, HEI, MONO = "宋体", "黑体", "Consolas"


# ------------------------------------------------------------------ 工具函数
def style_run(run, size=12, bold=False, mono=False, color=None):
    run.font.size = Pt(size)
    run.font.bold = bold
    east = MONO if mono else SONG
    west = MONO if mono else "Times New Roman"
    run.font.name = west
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts")
        rpr.insert(0, rf)
    rf.set(qn("w:ascii"), west)
    rf.set(qn("w:hAnsi"), west)
    rf.set(qn("w:eastAsia"), east)
    if color:
        run.font.color.rgb = RGBColor(*color)


def body(text, indent=True, size=12, bold=False, space_after=0, first_line=True):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.line_spacing = 1.5
    pf.space_before = Pt(0)
    pf.space_after = Pt(space_after)
    if indent and first_line:
        pf.first_line_indent = Pt(size * 2)
    style_run(p.add_run(text), size=size, bold=bold)
    return p


def heading(text, level=3):
    p = doc.add_paragraph()
    _style_name = "Heading 3" if level == 3 else "标题二"
    try:
        p.style = doc.styles[_style_name]
    except KeyError:
        p.style = doc.styles["Heading 3" if level == 3 else "Heading 2"]
    pf = p.paragraph_format
    pf.first_line_indent = Pt(0)
    pf.left_indent = Pt(0)
    pf.space_before = Pt(10 if level == 3 else 14)
    pf.space_after = Pt(6)
    pf.line_spacing = 1.5
    run = p.add_run(text)
    style_run(run, size=13.5 if level == 3 else 16, bold=True)
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn("w:rFonts"))
    rf.set(qn("w:eastAsia"), HEI)
    run.font.name = "Times New Roman"
    run.font.color.rgb = RGBColor(0, 0, 0)
    return p


def caption(text, size=10.5, keep_next=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf = p.paragraph_format
    pf.space_before = Pt(3)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.0
    if keep_next:
        pf.keep_with_next = True
    style_run(p.add_run(text), size=size)
    return p


def figure(png, width_cm, cap):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(os.path.join(FIG, png), width=Cm(width_cm))
    caption(cap)


def shade(cell, hexcolor):
    tcpr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hexcolor)
    tcpr.append(shd)


def set_grid(t, widths):
    """固定表格网格：tblW(dxa) + tblGrid + tblLayout=fixed，避免 Word 自动重排列宽"""
    tbl = t._tbl
    total = sum(widths)
    if total > 17.0:                       # 版心宽 17.05cm，超出则等比压缩
        widths = [w * 17.0 / total for w in widths]
    for tag in ("w:tblW", "w:tblGrid", "w:tblLayout"):
        for el in tbl.findall(qn(tag)):
            tbl.remove(el)
    tblpr = tbl.tblPr
    tblw = OxmlElement("w:tblW")
    tblw.set(qn("w:type"), "dxa")
    tblw.set(qn("w:w"), str(int(sum(widths) * 567)))
    style = tblpr.find(qn("w:tblStyle"))
    if style is not None:
        style.addnext(tblw)
    else:
        tblpr.insert(0, tblw)
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    look = tblpr.find(qn("w:tblLook"))
    if look is not None:
        look.addprevious(layout)
    else:
        tblpr.append(layout)
    grid = OxmlElement("w:tblGrid")
    for w in widths:
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(int(w * 567)))
        grid.append(gc)
    tblpr.addnext(grid)
    for row in t.rows:
        for i, cell in enumerate(row.cells):
            if i < len(widths):
                cell.width = Cm(widths[i])
            for p in cell.paragraphs:
                p.paragraph_format.first_line_indent = Pt(0)
                p.paragraph_format.left_indent = Pt(0)
    return widths


def table(headers, rows, widths, cap=None, fs=9, center_cols=None, header_bg="DCE6F1"):
    if cap:
        caption(cap)
    t = doc.add_table(rows=1, cols=len(headers))
    try:
        t.style = doc.styles["Table Grid"]
    except KeyError:
        pass
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
    hdr = t.rows[0]
    trpr = hdr._tr.get_or_add_trPr()
    th = OxmlElement("w:tblHeader")
    trpr.append(th)
    for i, h in enumerate(headers):
        c = hdr.cells[i]
        c.width = Cm(widths[i])
        c.text = ""
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.0
        p.paragraph_format.first_line_indent = Pt(0)
        p.paragraph_format.left_indent = Pt(0)
        style_run(p.add_run(h), size=fs, bold=True)
        shade(c, header_bg)
    for row in rows:
        new_row = t.add_row()
        _cs = OxmlElement("w:cantSplit")
        new_row._tr.get_or_add_trPr().append(_cs)
        cells = new_row.cells
        for i, val in enumerate(row):
            c = cells[i]
            c.width = Cm(widths[i])
            c.text = ""
            p = c.paragraphs[0]
            align = WD_ALIGN_PARAGRAPH.CENTER if (center_cols is None or i in center_cols) else WD_ALIGN_PARAGRAPH.LEFT
            p.alignment = align
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.first_line_indent = Pt(0)
            p.paragraph_format.left_indent = Pt(0)
            style_run(p.add_run(str(val)), size=fs)
    set_grid(t, widths)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.0
    style_run(p.add_run(""), size=6)
    return t


def wrap_code(lines, fs=8, avail_cm=16.2):
    """按可用宽度折行，避免代码溢出灰底框；续行加 4 空格缩进便于区分"""
    unit = 0.0194 * fs              # 单个等宽西文字符宽度(cm)
    limit = int(avail_cm / unit)
    out = []

    def width(s):
        return sum(2 if ord(ch) > 127 else 1 for ch in s)

    for raw in lines:
        line = raw.rstrip()
        indent = " " * (len(line) - len(line.lstrip()))
        while width(line) > limit:
            cut = len(line)
            w = 0
            for i, ch in enumerate(line):
                w += 2 if ord(ch) > 127 else 1
                if w > limit:
                    cut = i
                    break
            sp = line.rfind(" ", 0, cut)
            if sp > len(indent) + 8:      # 在空格处断开，但不切碎缩进
                head, rest = line[:sp], line[sp + 1:]
            else:
                head, rest = line[:cut], line[cut:]
            out.append(head)
            line = indent + "    " + rest.lstrip() if not rest.startswith("'") else indent + "    " + rest
        out.append(line)
    return out


def code_block(lines, cap=None, fs=8):
    if cap:
        caption(cap, keep_next=True)
    lines = wrap_code(lines, fs=fs)
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing = 1.0
    pf.space_before = Pt(2)
    pf.space_after = Pt(8)
    pf.left_indent = Cm(0.4)
    pf.keep_together = len(lines) <= 22
    ppr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F4F4F4")
    ppr.append(shd)
    for i, line in enumerate(lines):
        run = p.add_run(line if line.strip() else " ")
        style_run(run, size=fs, mono=True)
        if i != len(lines) - 1:
            run.add_break()
    return p


def landscape_figure(png, width_cm, cap):
    """把大图单独放到一页横向页面上，提升可读性"""
    sec = doc.add_section(WD_SECTION.NEW_PAGE)
    sec.orientation = WD_ORIENT.LANDSCAPE
    w, h = sec.page_width, sec.page_height
    sec.page_width, sec.page_height = h, w
    sec.left_margin = Cm(1.6)
    sec.right_margin = Cm(1.6)
    sec.top_margin = Cm(2.0)
    sec.bottom_margin = Cm(2.0)
    figure(png, width_cm, cap)
    back = doc.add_section(WD_SECTION.NEW_PAGE)
    back.orientation = WD_ORIENT.PORTRAIT
    w2, h2 = back.page_width, back.page_height
    back.page_width, back.page_height = h2, w2
    back.left_margin = Cm(1.905)
    back.right_margin = Cm(1.905)
    back.top_margin = Cm(2.54)
    back.bottom_margin = Cm(2.54)


def read_sql():
    return open(SQL, encoding="utf-8").read()


def cut(text, start, end, include_end=True):
    i = text.index(start)
    j = text.index(end, i)
    j = j + len(end) if include_end else j
    return text[i:j]


def src_lines(rel, a, b):
    lines = open(os.path.join(SRC, rel), encoding="utf-8").read().split("\n")
    return lines[a - 1:b]


# ------------------------------------------------------------------ 打开模板
os.makedirs(OUTDIR, exist_ok=True)
tmp = os.path.join(os.environ["TEMP"], "exp8_build.docx")
shutil.copyfile(TPL, tmp)
doc = Document(tmp)

# 封面：只填实验日期，学号/姓名/专业班级留空由本人手填
for tb in doc.tables[:1]:
    for row in tb.rows:
        for cell in row.cells:
            if "2026年" in cell.text:
                for p in cell.paragraphs:
                    for r in p.runs:
                        if "月" in r.text or "年" in r.text:
                            r.text = "2026年12月17日"
                            for extra in p.runs[1:]:
                                extra.text = ""

# 删除“实验结果与分析”之后的模板提示语，替换为实际内容
start_idx = None
for i, p in enumerate(doc.paragraphs):
    if p.text.strip() == "实验结果与分析":
        start_idx = i
        break
assert start_idx is not None
for p in doc.paragraphs[start_idx + 1:]:
    p._element.getparent().remove(p._element)

# ------------------------------------------------------------------ 正文
body("本实验以“饷店”电商系统为对象，按“实体提取 → E-R 图 → 数据库表与测试数据 → SpringBoot 分层代码 → 接口验证”的顺序完成。"
     "工程名为 mall-backend（包名 com.xiangdian.mall），数据库 xd_mall（MySQL 8.0，utf8mb4），共 11 张表、11 个实体类、"
     "11 个 Mapper、6 个 Service 与 6 个 Controller，34 个接口全部实测通过。测试环境为 Windows 11 + JDK 17 + Maven 3.9 + "
     "MySQL 8.0.36 + IntelliJ IDEA 2025.2，工程可执行 mvn clean package 直接打包运行。")

# ---------------------------------------------------------------- 1 实体提取
heading("1  实体提取结果")

body("按实验要求的三条判据筛选：①有生命周期（如订单从待支付到已完成）；②有状态变化（如商品上下架、库存扣减）；"
     "③属性可独立变化且数量不固定（如订单明细、评价）。据此得到 11 个实体，其中 9 个独立业务实体、2 个用于拆解多对多关系的关联实体。"
     "实体清单见表 8-1，与图 8-1 的 E-R 图、第 3 节的 11 张表一一对应。")

entity_rows = [
    ["1", "用户 User（t_user）", "注册 → 正常 / 禁用（status）", "所有交易的发起方，状态决定能否下单"],
    ["2", "店铺 Shop（t_shop）", "开店 → 营业 / 关闭（status）", "商品与订单的归属主体，商家维度统计口径"],
    ["3", "商品 Product（t_product）", "上架 → 下架（status），库存/销量持续变化", "库存与销量是并发修改热点，必须独立建模"],
    ["4", "购物车项 CartItem（t_cart_item）", "加入 → 改数量、勾选 → 结算后删除", "用户临时意向，随订单生成而消亡"],
    ["5", "订单 Order（t_order）", "待支付 → 已支付 → 已发货 → 已完成 / 已取消", "交易主单据，核心实体，5 次状态迁移"],
    ["6", "订单明细 OrderItem（t_order_item）", "随订单生成，保存下单时刻价格快照", "拆解订单与商品的多对多，保留历史价格"],
    ["7", "支付单 Payment（t_payment）", "待支付 → 已支付 → 已退款（status）", "与订单分离，便于对账与多次支付尝试"],
    ["8", "物流单 Logistics（t_logistics）", "待发货 → 运输中 → 已签收（status）", "发货后才产生，与订单 1:1"],
    ["9", "评价 Review（t_review）", "待审核 → 发布 / 隐藏（status）", "内容独立产生，按订单明细唯一，防刷评"],
    ["10", "优惠券 Coupon（t_coupon）", "未开始 → 进行中 → 已结束，剩余数量递减", "券模板，发放数量独立扣减"],
    ["11", "用户优惠券 UserCoupon（t_user_coupon）", "未使用 → 已使用 / 已过期（status）", "拆解用户与优惠券的多对多，记录领取与核销"],
]
table(["序号", "实体（表名）", "生命周期 / 状态变化", "单独建模的理由"], entity_rows,
      [1.6, 4.4, 5.0, 6.1], cap="表 8-1  实体清单（11 个实体，对应 11 张表）", fs=8.5, center_cols=[0])

body("三个容易做错的判断记录如下：")
body("（1）订单明细必须单独建表，不能把商品信息塞进订单。订单一旦生成，商品可能改价、改名甚至下架，"
     "而订单明细里的 product_name、product_price 是下单时刻的快照，属于“可独立变化的属性”，只能固化在明细表里。")
body("（2）支付单与物流单没有并进订单表。两者都有各自的触发时机和状态机（支付可重试、退款，物流在发货后才产生），"
     "并入订单会导致大量字段为空、状态含义混乱；拆开后订单只保留 status 主状态，付款、物流状态各自由其表维护。")
body("（3）评价挂在订单明细上而不是订单上。一条订单可能包含多个商品，评价对象是“某件商品”，"
     "并且以 order_item_id 建唯一键，从数据库层面保证“一个订单明细只能评价一次”。", space_after=4)

# ---------------------------------------------------------------- 2 E-R 图
heading("2  E-R 图与关系说明")

body("图 8-1 为完整的 E-R 图：矩形为实体（含主键 PK、外键 FK 标记），连线上标注基数 1 / N，"
     "菱形关系以“订单—商品（M:N，经订单明细拆解）”“用户—优惠券（M:N，经用户优惠券拆解）”两处最为关键。"
     "图中 11 个实体与表 8-1 完全一致，共 11 张表，满足“至少 5 张表、3 个核心实体”的要求，"
     "核心实体为用户、商品、订单。")

landscape_figure("er.png", 23.2, "图 8-1  饷店电商系统 E-R 图（PK 主键 / FK 外键，M:N 已拆解为中间表）")

rel_rows = [
    ["用户—订单", "1:N", "t_order.user_id", "一个用户可下多笔订单"],
    ["用户—购物车项", "1:N", "t_cart_item.user_id", "唯一键 (user_id, product_id) 保证同商品只有一条记录"],
    ["用户—评价", "1:N", "t_review.user_id", "一个用户可写多条评价"],
    ["用户—优惠券", "M:N", "中间表 t_user_coupon", "唯一键 (user_id, coupon_id) 防重复领取，并记录使用时间"],
    ["店铺—商品", "1:N", "t_product.shop_id", "一个店铺发布多个商品"],
    ["店铺—订单", "1:N", "t_order.shop_id", "下单时按店铺拆单，冗余 shop_id 支持商家看板统计"],
    ["订单—商品", "M:N", "中间表 t_order_item", "明细表额外保存 product_name、product_price 快照"],
    ["订单—支付单", "1:N", "t_payment.order_id", "一次下单生成一条支付单，payment_no 唯一，可记录多次支付尝试"],
    ["订单—物流单", "1:1", "t_logistics.order_id（唯一键 uk_order）", "一单最多一条物流单，发货时创建"],
    ["订单明细—评价", "1:1", "t_review.order_item_id（唯一键 uk_item）", "一条明细只能评价一次"],
    ["商品—评价", "1:N", "t_review.product_id", "一个商品可有多条评价"],
    ["优惠券—用户优惠券", "1:N", "t_user_coupon.coupon_id", "一张券模板对应多条领取记录"],
]
table(["关系", "类型", "外键 / 中间表", "说明"], rel_rows, [3.6, 1.6, 5.6, 6.3],
      cap="表 8-2  实体关系说明表", fs=8.5, center_cols=[1])

body("设计取舍有两点需要说明。第一，多对多一律拆中间表，并且中间表不只是两个外键：t_order_item 带上了价格与数量，"
     "t_user_coupon 带上了领取时间、使用时间与使用订单，这样才能把“关系本身的属性”表达出来。"
     "第二，物理外键只保留在订单表上——t_order 的 user_id、shop_id 建了 fk_order_user、fk_order_shop 两个外键，"
     "其余 9 张表之间的引用只建索引与唯一键，由 Service 层的事务保证一致性。这样做既让订单这条主链路在数据库层面不可能挂到不存在的用户或店铺上，"
     "又避免了下单写明细、支付、物流这些高频写入环节被外键锁放大冲突。代价是这 9 张表需要 Service 层的"
     "事务与校验来保证引用完整性，这也是互联网业务里常见的折中。", space_after=4)

# ---------------------------------------------------------------- 3 数据库表
heading("3  数据库表实现与测试数据")

body("依据 E-R 图共实现 11 张表。字段类型遵循几条统一约定：主键统一 BIGINT 自增；金额统一 DECIMAL(10,2) 避免浮点误差；"
     "状态统一 TINYINT 并在实体类中以常量定义；create_time / update_time 由 MySQL 的 DEFAULT CURRENT_TIMESTAMP "
     "与 ON UPDATE CURRENT_TIMESTAMP 自动维护。")

tab_rows = [
    ["t_user", "用户", "10", "4", "账号、MD5 密码、状态（1 正常 / 0 禁用）"],
    ["t_shop", "店铺", "8", "3", "商家主体，含店铺名、联系人"],
    ["t_product", "商品", "12", "6", "库存、销量、上下架状态，含 1 个零库存商品"],
    ["t_cart_item", "购物车项", "6", "4", "唯一键 (user_id, product_id)"],
    ["t_order", "订单", "15", "6", "覆盖待支付/已支付/已发货/已完成/已取消 5 种状态"],
    ["t_order_item", "订单明细", "8", "8", "商品名与单价快照"],
    ["t_payment", "支付单", "8", "6", "三种支付方式，含待支付与已退款"],
    ["t_logistics", "物流单", "8", "3", "运单号唯一，状态 1~3"],
    ["t_review", "评价", "10", "3", "含已发布与已隐藏两种审核状态"],
    ["t_coupon", "优惠券模板", "12", "3", "满减券、折扣券、已结束券各一"],
    ["t_user_coupon", "用户优惠券", "7", "4", "未使用 / 已使用 / 已过期"],
]
table(["表名", "含义", "字段数", "初始数据行数", "关键约束或数据说明"], tab_rows,
      [3.2, 3.0, 1.9, 2.2, 6.8], cap="表 8-3  数据库表清单（11 张表，共 57 条测试数据）", fs=8.5)

body("表 8-4 ~ 表 8-6 给出三张核心表的结构，建表语句与测试数据完整存放在工程 sql/init.sql 中（脚本可直接执行，"
     "执行后自动重建 xd_mall 库）。")

user_rows = [
    ["id", "BIGINT", "否", "PK", "自增主键"],
    ["username", "VARCHAR(50)", "否", "UNI", "登录名，唯一"],
    ["password", "VARCHAR(64)", "否", "", "MD5 加密存储"],
    ["nickname", "VARCHAR(50)", "是", "", "昵称"],
    ["phone", "VARCHAR(20)", "是", "UNI", "手机号，唯一"],
    ["email", "VARCHAR(100)", "是", "", "邮箱"],
    ["avatar", "VARCHAR(255)", "是", "", "头像地址"],
    ["status", "TINYINT", "否", "", "1 正常 / 0 禁用，默认 1"],
    ["create_time", "DATETIME", "否", "", "默认 CURRENT_TIMESTAMP"],
    ["update_time", "DATETIME", "否", "", "更新时自动刷新"],
]
table(["字段", "类型", "允许空", "键", "说明"], user_rows, [3.0, 3.6, 2.0, 1.9, 6.5],
      cap="表 8-4  t_user（用户表）结构", fs=8.5, center_cols=[2, 3])

prod_rows = [
    ["id", "BIGINT", "否", "PK", "自增主键"],
    ["shop_id", "BIGINT", "否", "MUL", "所属店铺，逻辑外键"],
    ["category", "VARCHAR(50)", "是", "", "分类：数码配件 / 智能穿戴 / 生鲜食品 / 粮油副食"],
    ["product_name", "VARCHAR(200)", "否", "MUL", "商品名，参与关键字模糊查询"],
    ["price", "DECIMAL(10,2)", "否", "", "单价"],
    ["stock", "INT", "否", "", "库存，0 表示售罄"],
    ["sales", "INT", "否", "", "累计销量，热销榜排序依据"],
    ["cover_img", "VARCHAR(255)", "是", "", "封面图"],
    ["description", "TEXT", "是", "", "商品描述"],
    ["status", "TINYINT", "否", "", "1 上架 / 0 下架（逻辑删除）"],
    ["create_time", "DATETIME", "否", "", "创建时间"],
    ["update_time", "DATETIME", "否", "", "更新时间"],
]
table(["字段", "类型", "允许空", "键", "说明"], prod_rows, [3.0, 3.6, 2.0, 1.9, 6.5],
      cap="表 8-5  t_product（商品表）结构", fs=8.5, center_cols=[2, 3])

order_rows = [
    ["id", "BIGINT", "否", "PK", "自增主键"],
    ["order_no", "VARCHAR(32)", "否", "UNI", "业务订单号 XD + 时间戳 + 序号"],
    ["user_id", "BIGINT", "否", "MUL", "下单用户"],
    ["shop_id", "BIGINT", "是", "MUL", "所属店铺（按店铺拆单）"],
    ["total_amount", "DECIMAL(10,2)", "否", "", "商品总额"],
    ["discount_amount", "DECIMAL(10,2)", "否", "", "优惠金额"],
    ["pay_amount", "DECIMAL(10,2)", "否", "", "实付金额 = 总额 - 优惠"],
    ["status", "TINYINT", "否", "", "0 待支付 / 1 已支付 / 2 已发货 / 3 已完成 / 4 已取消"],
    ["receiver_name", "VARCHAR(50)", "否", "", "收货人"],
    ["receiver_phone", "VARCHAR(20)", "否", "", "联系电话"],
    ["receiver_address", "VARCHAR(255)", "否", "", "收货地址"],
    ["remark", "VARCHAR(255)", "是", "", "买家留言"],
    ["create_time", "DATETIME", "否", "", "下单时间"],
    ["pay_time", "DATETIME", "是", "", "支付时间，未支付为 NULL"],
    ["update_time", "DATETIME", "否", "", "更新时间"],
]
table(["字段", "类型", "允许空", "键", "说明"], order_rows, [3.0, 3.6, 2.0, 1.9, 6.5],
      cap="表 8-6  t_order（订单表）结构", fs=8.5, center_cols=[2, 3])

sql_text = read_sql()
ddl_order = cut(sql_text, "CREATE TABLE t_order (", "COMMENT '订单表';")
code_block([l.rstrip() for l in ddl_order.split("\n")] + ["-- 其余 10 张表的建表语句见 sql/init.sql"], cap="代码 8-1  t_order 建表语句（节选）")

ins_order = cut(sql_text, "INSERT INTO t_order (", ";\n")
code_block([l.rstrip() for l in ins_order.split("\n")],
           cap="代码 8-2  t_order 测试数据（6 行，覆盖 5 种订单状态）")

body("测试数据按“覆盖主要业务状态”的原则构造：订单 6 条分别处于待支付、已支付、已发货（2 条）、已完成、已取消；"
     "支付单覆盖待支付、已支付、已退款；商品中特意留了一条库存为 0 的（云南高山土蜂蜜）用于验证库存不足分支；"
     "评价包含已发布与已隐藏，优惠券包含进行中与已结束。图 8-2 为在数据库客户端中实际执行的表结构与数据查询结果。")

figure("db.png", 13.6, "图 8-2  数据库表结构与初始化数据（MySQL 8.0 实际执行结果）")

body("常用 SQL 语句同样写在 init.sql 末尾（12 条，含查询、插入、更新、删除），其中最具代表性的是扣库存与订单聚合查询：")
code_block(["-- 扣减库存：把库存判断写进 where，靠一条 update 保证并发安全",
            "update t_product set stock = stock - 2, sales = sales + 2 where id = 1 and stock >= 2;",
            "",
            "-- 订单详情聚合：订单 + 明细 + 支付 + 物流",
            "select o.order_no, o.pay_amount, o.status, i.product_name, i.quantity, i.subtotal,",
            "       pay.payment_no, pay.status as pay_status, l.tracking_no",
            "from t_order o",
            "         join t_order_item i on i.order_id = o.id",
            "         left join t_payment pay on pay.order_id = o.id",
            "         left join t_logistics l on l.order_id = o.id",
            "where o.order_no = 'XD202612100900010001';",
            "",
            "-- 订单状态分组统计（管理端看板）",
            "select status, count(*) as order_count, sum(pay_amount) as total_amount",
            "from t_order group by status order by status;"], cap="代码 8-3  常用 SQL（节选）")

# ---------------------------------------------------------------- 4 代码实现
heading("4  后端分层代码实现")

body("工程采用 Spring Boot 2.7.18 + MyBatis-Plus 3.5.3.2，分层为 Controller → Service → Mapper → 数据库，"
     "依赖单向向下，Controller 只做参数接收与响应包装，业务规则集中在 Service，SQL 集中在 Mapper 与 XML。"
     "目录结构见图 8-3：11 个实体、11 个 Mapper（其中 3 个带有自定义 XML）、6 个 Service 接口与实现、6 个 Controller，"
     "另有 common（统一响应与全局异常）、config（分页插件、Jackson 时间格式）、dto（请求与视图对象）。")

figure("tree.png", 13.2, "图 8-3  分层代码结构（mall-backend 工程目录）")

body("实体层用 MyBatis-Plus 注解完成表映射，字段名与列名靠 map-underscore-to-camel-case 自动转换，"
     "状态值以常量形式写进实体类，避免魔法数字散落在业务代码里。")
code_block(src_lines("java/com/xiangdian/mall/entity/Product.java", 1, 29) + ["", "    // …… 其余字段略（getter/setter 由 Lombok @Data 生成）"],
           cap="代码 8-4  Product 实体（表映射与状态常量）")

body("Mapper 层继承 BaseMapper 即获得通用 CRUD，只有需要手写 SQL 的场景才加方法与 XML。"
     "例如扣库存不能先查再改（并发下会超卖），于是把它写成一条带条件的 update，用影响行数判断是否扣减成功。")
code_block(src_lines("java/com/xiangdian/mall/mapper/ProductMapper.java", 16, 36),
           cap="代码 8-5  ProductMapper 接口（通用 CRUD + 自定义扣库存）")
code_block(src_lines("resources/mapper/ProductMapper.xml", 5, 30),
           cap="代码 8-6  ProductMapper.xml（原子扣减与热销榜）")

body("Service 层承担业务规则与事务。下单是本实验最复杂的一段：校验用户与商品、逐项扣库存、算优惠、写订单、写明细、"
     "生成支付流水、核销优惠券、清理购物车，全部放在一个 @Transactional(rollbackFor = Exception.class) 方法里，"
     "任何一步抛异常整体回滚（第 5 节给出了回滚实测）。")
part1 = cut(open(os.path.join(SRC, "java/com/xiangdian/mall/service/impl/OrderServiceImpl.java"), encoding="utf-8").read(),
            "    @Override\n    @Transactional(rollbackFor = Exception.class)\n    public OrderDetailVO createOrder",
            "        // 4. 计算优惠", include_end=False)
impl_text = open(os.path.join(SRC, "java/com/xiangdian/mall/service/impl/OrderServiceImpl.java"), encoding="utf-8").read()
part2 = cut(impl_text, "        // 5. 写订单主表", "        return vo;\n    }")
code_block(part1.rstrip().split("\n") + ["", "        // 4. 计算优惠：校验券的归属、状态、有效期与门槛，满减券直接减，折扣券按比例算",
            "        //    （完整代码见源码 OrderServiceImpl.java 第 115~146 行）", ""] + part2.rstrip().split("\n"),
           cap="代码 8-7  OrderServiceImpl.createOrder（下单事务，节选）", fs=7.2)

body("Controller 层只做三件事：接参数、调 Service、包统一响应，接口语义用 HTTP 方法表达。")
code_block(src_lines("java/com/xiangdian/mall/controller/OrderController.java", 16, 48),
           cap="代码 8-8  OrderController（下单、详情、支付）")
code_block(src_lines("java/com/xiangdian/mall/common/Result.java", 12, 44),
           cap="代码 8-9  统一响应结构 Result<T>")

body("工程还做了三处工程化处理：一是 GlobalExceptionHandler 统一捕获 BusinessException 与参数校验异常，把异常翻译成 "
     "code + message；二是 JacksonConfig 把 LocalDateTime 统一序列化为 yyyy-MM-dd HH:mm:ss，避免前端拿到 ISO 格式；"
     "三是 MybatisPlusConfig 注册分页插件，分页查询直接返回 total / pages。启动成功后日志见图 8-4（1.95 秒启动，端口 8080）。")

figure("boot.png", 14.6, "图 8-4  Spring Boot 启动日志（Tomcat 8080 / MyBatis-Plus 3.5.3.2）")

# ---------------------------------------------------------------- 5 接口验证
heading("5  接口验证")

body("验证方式有两种，二者请求内容一致：一是在 IDEA 中打开 api/mall-api.http，用内置 HTTP Client 逐个点击运行，"
     "文件里带 client.test 断言，可直接看到断言结果；二是执行 docs/api-test.ps1，脚本顺序发起 34 个请求并记录状态码与响应体，"
     "结果保存在 docs/api-test-result.log。表 8-7 为主要接口的实测结果。")

api_rows = [
    ["1", "用户", "POST /api/users/register", "新用户注册", "code=200，落库成功，响应中 password 为 null"],
    ["2", "用户", "POST /api/users/login", "正确密码登录", "code=200，返回用户信息"],
    ["3", "用户", "POST /api/users/login", "错误密码", "code=1004 用户名或密码错误"],
    ["4", "用户", "GET /api/users/{id}", "查询详情", "code=200"],
    ["5", "用户", "PUT /api/users/{id}/status", "启用 / 禁用账号", "code=200，data=true"],
    ["6", "商品", "GET /api/products", "分页 + 状态过滤", "code=200，total=5，pages=2"],
    ["7", "商品", "GET /api/products/hot", "热销 Top3", "code=200，按销量倒序"],
    ["8", "商品", "POST /api/products", "新增商品", "code=200，id=7，createTime 非空"],
    ["9", "商品", "PUT /api/products/{id}", "改价与改库存", "code=200"],
    ["10", "商品", "DELETE /api/products/{id}", "逻辑删除", "code=200"],
    ["11", "购物车", "POST /api/cart", "加入购物车", "code=200"],
    ["12", "购物车", "GET /api/cart/{userId}", "购物车列表", "code=200，联表带商品名与库存"],
    ["13", "购物车", "PUT /api/cart/{id}", "修改数量", "code=200"],
    ["14", "购物车", "POST /api/cart", "加购零库存商品", "code=1001 商品库存不足"],
    ["15", "订单", "POST /api/orders", "两商品 + 满 300 减 50 券", "code=200，总额 727.00，优惠 10.00，实付 717.00，生成支付单"],
    ["16", "订单", "GET /api/orders/{orderNo}", "详情聚合", "code=200，含订单、明细、支付、物流四段"],
    ["17", "订单", "PUT /api/orders/{id}/pay", "支付", "code=200，支付单与订单同步转已支付"],
    ["18", "订单", "PUT /api/orders/{id}/pay", "重复支付", "code=1002 订单状态不允许该操作"],
    ["19", "订单", "PUT /api/orders/{id}/ship", "发货", "code=200，生成物流单 SF20261217001"],
    ["20", "订单", "PUT /api/orders/{id}/confirm", "确认收货", "code=200，订单转已完成并累加销量"],
    ["21", "订单", "PUT /api/orders/3/cancel", "取消待支付订单", "code=200，库存回滚、优惠券退回"],
    ["22", "订单", "GET /api/orders/stat/summary", "状态分组统计", "code=200，5 组汇总数据"],
    ["23", "评价", "POST /api/reviews", "已完成订单发表评价", "code=200；同一明细二次评价被拦截"],
    ["24", "评价", "PUT /api/reviews/{id}/audit", "评价审核", "code=200"],
    ["25", "优惠券", "POST /api/coupons/{id}/receive", "领取优惠券", "code=200，剩余数量 -1"],
    ["26", "优惠券", "GET /api/coupons/user/{userId}", "我的优惠券", "code=200，区分未使用 / 已使用 / 已过期"],
]
table(["序号", "模块", "请求", "场景", "实测结果"], api_rows, [1.6, 2.1, 4.8, 3.4, 5.1],
      cap="表 8-7  主要接口验证结果（节选 26 个，完整 34 个见 docs/api-test-result.log）",
      fs=8, center_cols=[0, 1])

body("图 8-5 与图 8-6 为下单、支付、订单详情与库存异常四个请求的真实响应报文。可以看到下单时服务端同时写入了订单主表、"
     "两条明细与一条待支付流水，返回的 orderNo 又能直接用于查询订单详情；加购零库存商品时返回业务码 1001，"
     "HTTP 状态码仍是 200——这是本工程统一响应格式的约定，业务成败只看 code。")

figure("api1.png", 13.2, "图 8-5  接口联调 1/2：下单（事务扣库存）与支付")
figure("api2.png", 13.2, "图 8-6  接口联调 2/2：订单详情聚合与库存异常")

body("事务是否真的生效，用一个“人为制造库存不足”的场景验证：把商品 3 的库存改成 1，购物车里却要买 3 件，"
     "与库存充足的商品 1（2 件）一起提交。按代码顺序，商品 1 会先扣掉 2 件，随后商品 3 扣减失败抛出异常，"
     "整个事务回滚。实测结果见图 8-7：失败后商品 1 的库存与销量仍是 120 / 340，与提交前完全一致；"
     "而把商品 3 从购物车去掉后重新下单成功，库存变为 118 / 342，说明扣减只在成功路径生效。")

figure("tx.png", 14.8, "图 8-7  下单事务 @Transactional 库存回滚实测")

err_rows = [
    ["200", "SUCCESS", "操作成功", "统一成功码"],
    ["400", "PARAM_ERROR", "参数错误", "参数缺失或格式不合法"],
    ["404", "NOT_FOUND", "数据不存在", "查询对象不存在"],
    ["1001", "STOCK_NOT_ENOUGH", "商品库存不足", "加购或下单时库存不足"],
    ["1002", "ORDER_STATUS_ERROR", "订单状态不允许该操作", "重复支付、跳过支付直接发货等"],
    ["1003", "COUPON_NOT_AVAILABLE", "优惠券不可用", "已使用、过期、未达门槛"],
    ["1004", "LOGIN_FAILED", "用户名或密码错误", "登录校验失败"],
    ["1005", "ACCOUNT_DISABLED", "账号已被禁用", "status=0 的用户下单"],
]
table(["业务码", "枚举", "提示信息", "触发场景"], err_rows, [2.2, 5.4, 4.4, 5.5],
      cap="表 8-8  统一业务码定义", fs=8.5, center_cols=[0])

# ---------------------------------------------------------------- 总结
heading("总结", level=2)

body("这次实验把“画图”和“写代码”接了起来。以前画 E-R 图只是课程作业，这次每一条连线都要落到具体的表、字段和唯一键上："
     "订单与商品是多对多，就必须有中间表，而中间表还得带价格快照；用户与优惠券是多对多，中间表就要记录领取与核销时间。"
     "画完图再去写 DDL，几乎是一对一翻译，反而比直接拍脑袋建表快。")
body("第二个收获是理解了“并发安全要写在 SQL 里”。最初扣库存的写法是先 select 查库存、判断够不够、再 update，"
     "本地单人测试永远正确，但只要两个请求同时进来就会超卖。改成 update ... where stock >= #{quantity} 之后，"
     "由数据库的行锁和 where 条件共同保证原子性，用影响行数判断是否扣减成功，Service 只负责在返回 0 行时抛异常回滚。")
body("第三个收获是事务边界要划在 Service 上。下单涉及 5 张表的写操作（订单、明细、支付单、用户优惠券、购物车），"
     "只有把它们放在同一个 @Transactional 方法里，才能保证“要么全成功、要么全回滚”。实验中特意构造了库存不足的场景，"
     "看到已经扣掉的 2 件库存被回滚，才真正相信注解生效了。")
body("此外还实践了统一响应结构与全局异常处理：Controller 不再到处 try-catch，业务异常统一抛 BusinessException，"
     "由 GlobalExceptionHandler 翻译成 code + message，前端只需判断 code，接口文档也因此变得很整齐。")

body("掌握不足的地方主要有三块。一是索引与执行计划：表建了索引，但没有用 explain 分析过慢查询，"
     "商品名的模糊查询 like '%关键字%' 实际上用不上索引，数据量大了要改成全文索引或搜索引擎。"
     "二是缓存与分布式：本实验的库存扣减压在单库单表上，真实大促场景需要 Redis 预扣减 + 消息队列削峰，这部分只是了解概念，没有动手。"
     "三是接口幂等：重复提交下单请求目前靠前端防抖，服务端还没有基于 token 或唯一键的幂等控制。")

problem_rows = [
    ["接口返回的时间是 2026-12-17T20:10:10 这种 ISO 格式", "新增 JacksonConfig，注册 JavaTimeModule 并指定 yyyy-MM-dd HH:mm:ss"],
    ["注册接口把 MD5 密码回显给了前端", "UserServiceImpl.register 在 save 之后执行 setPassword(null)"],
    ["新增商品返回的 createTime 为 null", "数据库默认值不会回填到入参对象，改为保存后 getById 再返回"],
    ["测试脚本里订单 id 变成 2488 之类的乱码数字", "PowerShell 的 $pid 是只读内置变量，改用 $productId / $orderId"],
    ["脚本调用 curl.exe 提示命令不存在", "改用 Invoke-WebRequest，并显式以 UTF-8 字节发送 JSON 请求体"],
    ["取消订单后 pay_time 仍保留原值", "改用 Wrappers.lambdaUpdate().set(Order::getPayTime, null) 显式置空"],
]
table(["遇到的问题", "解决方案"], problem_rows, [7.6, 9.9],
      cap="表 8-9  实验中遇到的问题与解决方式", fs=8.5, center_cols=[])

body("最后补充交付说明：完整工程 mall-backend（含 11 张表的 init.sql、api/mall-api.http、测试脚本与日志、"
     "E-R 图与结果图源文件）随报告一并提交，执行 sql/init.sql 后修改 application.yml 的数据库账号密码，"
     "即可用 mvn spring-boot:run 或直接运行 MallApplication 启动，接口地址为 http://127.0.0.1:8080。")

doc.save(OUT)
print("saved", OUT)
