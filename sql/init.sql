-- =====================================================================
-- 饷店电商系统 数据库初始化脚本  init.sql
-- 实验八：数据库与后端代码搭建
-- 数据库：MySQL 8.0    字符集：utf8mb4
-- 说明：11 张表，覆盖 用户 / 店铺 / 商品 / 购物车 / 订单 / 明细 / 支付 /
--       物流 / 评价 / 优惠券 / 用户优惠券，每表含 3~5 行以上测试数据
-- =====================================================================

DROP DATABASE IF EXISTS xd_mall;
CREATE DATABASE xd_mall DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE xd_mall;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 1. 用户表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_user;
CREATE TABLE t_user (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '用户ID，主键',
    username    VARCHAR(50)  NOT NULL COMMENT '登录名',
    password    VARCHAR(64)  NOT NULL COMMENT '密码（MD5）',
    nickname    VARCHAR(50)  DEFAULT NULL COMMENT '昵称',
    phone       VARCHAR(20)  DEFAULT NULL COMMENT '手机号',
    email       VARCHAR(100) DEFAULT NULL COMMENT '邮箱',
    avatar      VARCHAR(255) DEFAULT NULL COMMENT '头像地址',
    status      TINYINT      NOT NULL DEFAULT 1 COMMENT '状态：1-正常 0-禁用',
    create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_username (username),
    UNIQUE KEY uk_phone (phone)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '用户表';

-- ---------------------------------------------------------------------
-- 2. 店铺表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_shop;
CREATE TABLE t_shop (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '店铺ID，主键',
    shop_name   VARCHAR(100) NOT NULL COMMENT '店铺名称',
    owner_id    BIGINT       NOT NULL COMMENT '店主ID，外键 → t_user.id',
    logo        VARCHAR(255) DEFAULT NULL COMMENT '店铺Logo',
    description VARCHAR(500) DEFAULT NULL COMMENT '店铺简介',
    rating      DECIMAL(2, 1) NOT NULL DEFAULT 5.0 COMMENT '店铺评分',
    status      TINYINT      NOT NULL DEFAULT 0 COMMENT '状态：0-待审核 1-营业中 2-关闭',
    create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '开店时间',
    PRIMARY KEY (id),
    KEY idx_owner (owner_id),
    CONSTRAINT fk_shop_owner FOREIGN KEY (owner_id) REFERENCES t_user (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '店铺表';

-- ---------------------------------------------------------------------
-- 3. 商品表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_product;
CREATE TABLE t_product (
    id           BIGINT        NOT NULL AUTO_INCREMENT COMMENT '商品ID，主键',
    shop_id      BIGINT        NOT NULL COMMENT '店铺ID，外键 → t_shop.id',
    category     VARCHAR(50)   DEFAULT NULL COMMENT '商品分类',
    product_name VARCHAR(200)  NOT NULL COMMENT '商品名称',
    price        DECIMAL(10, 2) NOT NULL COMMENT '售价',
    stock        INT           NOT NULL DEFAULT 0 COMMENT '库存',
    sales        INT           NOT NULL DEFAULT 0 COMMENT '销量',
    cover_img    VARCHAR(255)  DEFAULT NULL COMMENT '主图地址',
    description  TEXT COMMENT '商品详情',
    status       TINYINT       NOT NULL DEFAULT 1 COMMENT '状态：1-上架 0-下架',
    create_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY idx_shop (shop_id),
    KEY idx_name (product_name),
    CONSTRAINT fk_product_shop FOREIGN KEY (shop_id) REFERENCES t_shop (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '商品表';

-- ---------------------------------------------------------------------
-- 4. 购物车表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_cart_item;
CREATE TABLE t_cart_item (
    id          BIGINT   NOT NULL AUTO_INCREMENT COMMENT '购物车项ID，主键',
    user_id     BIGINT   NOT NULL COMMENT '用户ID，外键 → t_user.id',
    product_id  BIGINT   NOT NULL COMMENT '商品ID，外键 → t_product.id',
    quantity    INT      NOT NULL DEFAULT 1 COMMENT '数量',
    checked     TINYINT  NOT NULL DEFAULT 1 COMMENT '是否勾选：1-是 0-否',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '加入时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_product (user_id, product_id),
    KEY idx_product (product_id),
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES t_user (id),
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES t_product (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '购物车表';

-- ---------------------------------------------------------------------
-- 5. 订单表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_order;
CREATE TABLE t_order (
    id               BIGINT        NOT NULL AUTO_INCREMENT COMMENT '订单ID，主键',
    order_no         VARCHAR(32)   NOT NULL COMMENT '订单号，业务唯一键',
    user_id          BIGINT        NOT NULL COMMENT '下单用户，外键 → t_user.id',
    shop_id          BIGINT        DEFAULT NULL COMMENT '店铺ID，外键 → t_shop.id',
    total_amount     DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT '商品总额',
    discount_amount  DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT '优惠金额',
    pay_amount       DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT '实付金额',
    status           TINYINT       NOT NULL DEFAULT 0 COMMENT '0-待支付 1-已支付 2-已发货 3-已完成 4-已取消 5-已退款',
    receiver_name    VARCHAR(50)   NOT NULL COMMENT '收货人',
    receiver_phone   VARCHAR(20)   NOT NULL COMMENT '收货电话',
    receiver_address VARCHAR(255)  NOT NULL COMMENT '收货地址',
    remark           VARCHAR(255)  DEFAULT NULL COMMENT '订单备注',
    create_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '下单时间',
    pay_time         DATETIME      DEFAULT NULL COMMENT '支付时间',
    update_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_order_no (order_no),
    KEY idx_user_status (user_id, status),
    KEY idx_shop (shop_id),
    CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES t_user (id),
    CONSTRAINT fk_order_shop FOREIGN KEY (shop_id) REFERENCES t_shop (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '订单表';

-- ---------------------------------------------------------------------
-- 6. 订单明细表（拆解 订单-商品 多对多）
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_order_item;
CREATE TABLE t_order_item (
    id            BIGINT        NOT NULL AUTO_INCREMENT COMMENT '明细ID，主键',
    order_id      BIGINT        NOT NULL COMMENT '订单ID，外键 → t_order.id',
    product_id    BIGINT        NOT NULL COMMENT '商品ID，外键 → t_product.id',
    product_name  VARCHAR(200)  NOT NULL COMMENT '下单时商品名称快照',
    product_price DECIMAL(10, 2) NOT NULL COMMENT '下单时单价快照',
    quantity      INT           NOT NULL DEFAULT 1 COMMENT '数量',
    subtotal      DECIMAL(10, 2) NOT NULL COMMENT '小计',
    create_time   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    KEY idx_order (order_id),
    KEY idx_product (product_id),
    CONSTRAINT fk_item_order FOREIGN KEY (order_id) REFERENCES t_order (id),
    CONSTRAINT fk_item_product FOREIGN KEY (product_id) REFERENCES t_product (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '订单明细表';

-- ---------------------------------------------------------------------
-- 7. 支付记录表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_payment;
CREATE TABLE t_payment (
    id          BIGINT        NOT NULL AUTO_INCREMENT COMMENT '支付ID，主键',
    payment_no  VARCHAR(32)   NOT NULL COMMENT '支付流水号，唯一',
    order_id    BIGINT        NOT NULL COMMENT '订单ID，外键 → t_order.id',
    pay_type    TINYINT       NOT NULL DEFAULT 0 COMMENT '支付方式：0-未选择 1-支付宝 2-微信 3-余额',
    pay_amount  DECIMAL(10, 2) NOT NULL COMMENT '支付金额',
    status      TINYINT       NOT NULL DEFAULT 0 COMMENT '0-待支付 1-成功 2-失败 3-已退款',
    pay_time    DATETIME      DEFAULT NULL COMMENT '支付完成时间',
    create_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_payment_no (payment_no),
    KEY idx_order (order_id),
    CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES t_order (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '支付记录表';

-- ---------------------------------------------------------------------
-- 8. 物流表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_logistics;
CREATE TABLE t_logistics (
    id                 BIGINT      NOT NULL AUTO_INCREMENT COMMENT '物流ID，主键',
    order_id           BIGINT      NOT NULL COMMENT '订单ID，外键 → t_order.id',
    logistics_company  VARCHAR(50) NOT NULL COMMENT '物流公司',
    tracking_no        VARCHAR(50) NOT NULL COMMENT '运单号',
    receiver_city      VARCHAR(50) DEFAULT NULL COMMENT '收货城市',
    status             TINYINT     NOT NULL DEFAULT 0 COMMENT '0-待揽收 1-运输中 2-派送中 3-已签收',
    create_time        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发货时间',
    update_time        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_order (order_id),
    UNIQUE KEY uk_tracking (tracking_no),
    CONSTRAINT fk_logistics_order FOREIGN KEY (order_id) REFERENCES t_order (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '物流表';

-- ---------------------------------------------------------------------
-- 9. 评价表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_review;
CREATE TABLE t_review (
    id            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '评价ID，主键',
    order_item_id BIGINT       NOT NULL COMMENT '订单明细ID，外键 → t_order_item.id',
    user_id       BIGINT       NOT NULL COMMENT '评价用户，外键 → t_user.id',
    product_id    BIGINT       NOT NULL COMMENT '商品ID，外键 → t_product.id',
    rating        TINYINT      NOT NULL DEFAULT 5 COMMENT '评分 1~5 星',
    content       VARCHAR(500) DEFAULT NULL COMMENT '评价内容',
    images        VARCHAR(500) DEFAULT NULL COMMENT '图片地址，逗号分隔',
    anonymous     TINYINT      NOT NULL DEFAULT 0 COMMENT '1-匿名 0-实名',
    status        TINYINT      NOT NULL DEFAULT 1 COMMENT '0-待审核 1-已发布 2-隐藏',
    create_time   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '评价时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_item (order_item_id),
    KEY idx_product (product_id),
    CONSTRAINT fk_review_item FOREIGN KEY (order_item_id) REFERENCES t_order_item (id),
    CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES t_user (id),
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES t_product (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '评价表';

-- ---------------------------------------------------------------------
-- 10. 优惠券模板表
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_coupon;
CREATE TABLE t_coupon (
    id               BIGINT        NOT NULL AUTO_INCREMENT COMMENT '优惠券ID，主键',
    coupon_name      VARCHAR(100)  NOT NULL COMMENT '券名称',
    coupon_type      TINYINT       NOT NULL DEFAULT 1 COMMENT '1-满减 2-折扣',
    threshold_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT '使用门槛',
    discount_amount  DECIMAL(10, 2) DEFAULT NULL COMMENT '满减金额',
    discount_rate    DECIMAL(3, 2) DEFAULT NULL COMMENT '折扣率，0.90 表示九折',
    start_time       DATETIME      NOT NULL COMMENT '生效时间',
    end_time         DATETIME      NOT NULL COMMENT '失效时间',
    total_count      INT           NOT NULL DEFAULT 0 COMMENT '发行总量',
    remain_count     INT           NOT NULL DEFAULT 0 COMMENT '剩余数量',
    status           TINYINT       NOT NULL DEFAULT 1 COMMENT '1-启用 0-停用',
    create_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    KEY idx_time (start_time, end_time)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '优惠券模板表';

-- ---------------------------------------------------------------------
-- 11. 用户优惠券表（拆解 用户-优惠券 多对多）
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS t_user_coupon;
CREATE TABLE t_user_coupon (
    id           BIGINT   NOT NULL AUTO_INCREMENT COMMENT '主键',
    user_id      BIGINT   NOT NULL COMMENT '用户ID，外键 → t_user.id',
    coupon_id    BIGINT   NOT NULL COMMENT '优惠券ID，外键 → t_coupon.id',
    order_id     BIGINT   DEFAULT NULL COMMENT '使用的订单ID，外键 → t_order.id',
    status       TINYINT  NOT NULL DEFAULT 0 COMMENT '0-未使用 1-已使用 2-已过期',
    receive_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '领取时间',
    use_time     DATETIME DEFAULT NULL COMMENT '使用时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_coupon (user_id, coupon_id),
    KEY idx_coupon (coupon_id),
    CONSTRAINT fk_uc_user FOREIGN KEY (user_id) REFERENCES t_user (id),
    CONSTRAINT fk_uc_coupon FOREIGN KEY (coupon_id) REFERENCES t_coupon (id),
    CONSTRAINT fk_uc_order FOREIGN KEY (order_id) REFERENCES t_order (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '用户优惠券表';

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- 测试数据（密码统一为 123456 的 MD5：e10adc3949ba59abbe56e057f20f883e）
-- =====================================================================

INSERT INTO t_user (id, username, password, nickname, phone, email, status, create_time) VALUES
(1, 'zhangwei', 'e10adc3949ba59abbe56e057f20f883e', '张伟', '13800138001', 'zhangwei@xd.com', 1, '2026-10-01 09:00:00'),
(2, 'lina', 'e10adc3949ba59abbe56e057f20f883e', '李娜', '13900139002', 'lina@xd.com', 1, '2026-10-03 10:20:00'),
(3, 'wangfang', 'e10adc3949ba59abbe56e057f20f883e', '王芳', '13700137003', 'wangfang@xd.com', 0, '2026-10-05 11:30:00'),
(4, 'chenqiang', 'e10adc3949ba59abbe56e057f20f883e', '陈强', '13600136004', 'chenqiang@xd.com', 1, '2026-10-08 14:10:00');

INSERT INTO t_shop (id, shop_name, owner_id, logo, description, rating, status, create_time) VALUES
(1, '饷店官方旗舰店', 2, '/img/shop1.png', '数码与智能配件自营店', 4.8, 1, '2026-10-10 09:00:00'),
(2, '山货优选生活馆', 3, '/img/shop2.png', '原产地农副特产直供', 4.6, 1, '2026-10-12 10:00:00'),
(3, '潮流数码专营店', 4, '/img/shop3.png', '新店审核中', 5.0, 0, '2026-12-01 16:00:00');

INSERT INTO t_product (id, shop_id, category, product_name, price, stock, sales, cover_img, description, status, create_time) VALUES
(1, 1, '数码配件', '无线蓝牙耳机 Pro', 299.00, 120, 340, '/img/p1.png', '主动降噪，续航 36 小时', 1, '2026-10-15 09:00:00'),
(2, 1, '数码配件', '便携充电宝 20000mAh', 129.00, 200, 520, '/img/p2.png', '双向快充，支持 PD30W', 1, '2026-10-15 09:10:00'),
(3, 1, '智能穿戴', '智能运动手环 5 代', 199.00, 80, 156, '/img/p3.png', '心率血氧监测，50 米防水', 1, '2026-10-16 09:20:00'),
(4, 2, '生鲜食品', '农家散养土鸡蛋 30 枚装', 49.90, 60, 780, '/img/p4.png', '当日捡拾，冷链发货', 1, '2026-10-18 08:30:00'),
(5, 2, '粮油副食', '云南高山土蜂蜜 500g', 89.00, 0, 430, '/img/p5.png', '波美度 42，无添加', 1, '2026-10-18 08:40:00'),
(6, 2, '粮油副食', '手工红薯粉条 2 斤', 25.80, 150, 96, '/img/p6.png', '纯红薯淀粉，无明矾', 0, '2026-10-20 15:00:00');

INSERT INTO t_cart_item (id, user_id, product_id, quantity, checked, create_time) VALUES
(1, 1, 1, 2, 1, '2026-12-16 20:10:00'),
(2, 1, 2, 1, 1, '2026-12-16 20:12:00'),
(3, 2, 4, 3, 1, '2026-12-17 08:30:00'),
(4, 4, 3, 1, 0, '2026-12-17 09:05:00');

INSERT INTO t_coupon (id, coupon_name, coupon_type, threshold_amount, discount_amount, discount_rate, start_time, end_time, total_count, remain_count, status) VALUES
(1, '满 100 减 10', 1, 100.00, 10.00, NULL, '2026-11-01 00:00:00', '2027-01-31 23:59:59', 1000, 856, 1),
(2, '满 300 减 50', 1, 300.00, 50.00, NULL, '2026-11-11 00:00:00', '2027-02-28 23:59:59', 500, 213, 1),
(3, '全场 9 折券', 2, 50.00, NULL, 0.90, '2026-12-01 00:00:00', '2026-12-31 23:59:59', 200, 45, 1);

INSERT INTO t_order (id, order_no, user_id, shop_id, total_amount, discount_amount, pay_amount, status, receiver_name, receiver_phone, receiver_address, remark, create_time, pay_time) VALUES
(1, 'XD202612100900010001', 1, 1, 627.00, 50.00, 577.00, 3, '张伟', '13800138001', '河南省濮阳市华龙区中原路 1 号', '请尽快发货', '2026-12-10 09:00:00', '2026-12-10 09:05:00'),
(2, 'XD202612121530020002', 1, 1, 199.00, 0.00, 199.00, 2, '张伟', '13800138001', '河南省濮阳市华龙区中原路 1 号', NULL, '2026-12-12 15:30:00', '2026-12-12 15:32:00'),
(3, 'XD202612151020030003', 2, 2, 149.70, 0.00, 149.70, 0, '李娜', '13900139002', '河南省郑州市金水区花园路 88 号', '放快递柜', '2026-12-15 10:20:00', NULL),
(4, 'XD202612161840040004', 4, 1, 129.00, 0.00, 129.00, 2, '陈强', '13600136004', '河南省洛阳市洛龙区开元大道 5 号', NULL, '2026-12-16 18:40:00', '2026-12-16 18:41:00'),
(5, 'XD202612171015050005', 2, 2, 89.00, 10.00, 79.00, 4, '李娜', '13900139002', '河南省郑州市金水区花园路 88 号', '不想要了', '2026-12-17 10:15:00', NULL),
(6, 'XD202612171130060006', 3, 1, 598.00, 0.00, 598.00, 1, '王芳', '13700137003', '河南省安阳市文峰区中华路 9 号', NULL, '2026-12-17 11:30:00', '2026-12-17 11:35:00');

INSERT INTO t_order_item (id, order_id, product_id, product_name, product_price, quantity, subtotal, create_time) VALUES
(1, 1, 1, '无线蓝牙耳机 Pro', 299.00, 1, 299.00, '2026-12-10 09:00:00'),
(2, 1, 2, '便携充电宝 20000mAh', 129.00, 1, 129.00, '2026-12-10 09:00:00'),
(3, 1, 3, '智能运动手环 5 代', 199.00, 1, 199.00, '2026-12-10 09:00:00'),
(4, 2, 3, '智能运动手环 5 代', 199.00, 1, 199.00, '2026-12-12 15:30:00'),
(5, 3, 4, '农家散养土鸡蛋 30 枚装', 49.90, 3, 149.70, '2026-12-15 10:20:00'),
(6, 4, 2, '便携充电宝 20000mAh', 129.00, 1, 129.00, '2026-12-16 18:40:00'),
(7, 5, 5, '云南高山土蜂蜜 500g', 89.00, 1, 89.00, '2026-12-17 10:15:00'),
(8, 6, 1, '无线蓝牙耳机 Pro', 299.00, 2, 598.00, '2026-12-17 11:30:00');

INSERT INTO t_payment (id, payment_no, order_id, pay_type, pay_amount, status, pay_time, create_time) VALUES
(1, 'PAYXD202612100900010001', 1, 1, 577.00, 1, '2026-12-10 09:05:00', '2026-12-10 09:00:00'),
(2, 'PAYXD202612121530020002', 2, 2, 199.00, 1, '2026-12-12 15:32:00', '2026-12-12 15:30:00'),
(3, 'PAYXD202612151020030003', 3, 0, 149.70, 0, NULL, '2026-12-15 10:20:00'),
(4, 'PAYXD202612161840040004', 4, 3, 129.00, 1, '2026-12-16 18:41:00', '2026-12-16 18:40:00'),
(5, 'PAYXD202612171015050005', 5, 1, 79.00, 2, NULL, '2026-12-17 10:15:00'),
(6, 'PAYXD202612171130060006', 6, 2, 598.00, 1, '2026-12-17 11:35:00', '2026-12-17 11:30:00');

INSERT INTO t_logistics (id, order_id, logistics_company, tracking_no, receiver_city, status, create_time) VALUES
(1, 1, '顺丰速运', 'SF1234567890123', '濮阳市', 3, '2026-12-10 14:00:00'),
(2, 2, '中通快递', 'ZT9876543210987', '濮阳市', 2, '2026-12-13 09:20:00'),
(3, 4, '圆通速递', 'YT5566778899001', '洛阳市', 1, '2026-12-17 08:00:00');

INSERT INTO t_review (id, order_item_id, user_id, product_id, rating, content, images, anonymous, status, create_time) VALUES
(1, 1, 1, 1, 5, '降噪效果超出预期，通勤路上很安静，续航也够用。', '/img/r1.png', 0, 1, '2026-12-14 20:10:00'),
(2, 2, 1, 2, 4, '充电很快，就是有点重，出差带着还行。', NULL, 0, 1, '2026-12-14 20:15:00'),
(3, 3, 1, 3, 3, '手环功能挺全，就是表带偏硬。', NULL, 1, 2, '2026-12-14 20:20:00');

INSERT INTO t_user_coupon (id, user_id, coupon_id, order_id, status, receive_time, use_time) VALUES
(1, 1, 1, NULL, 0, '2026-12-09 10:00:00', NULL),
(2, 1, 2, 1, 1, '2026-12-09 10:01:00', '2026-12-10 09:00:00'),
(3, 2, 1, NULL, 0, '2026-12-14 16:20:00', NULL),
(4, 4, 3, NULL, 2, '2026-11-25 09:00:00', NULL);

-- =====================================================================
-- 常用 SQL 语句（对应后端接口的典型查询 / 插入 / 更新 / 删除）
-- =====================================================================
-- 1. 商品条件分页查询：上架商品 + 分类 + 关键字，按销量倒序取第 1 页
select id, product_name, price, stock, sales
from t_product
where status = 1 and category = '数码配件' and product_name like '%耳机%'
order by sales desc, id asc
limit 0, 10;

-- 2. 商品详情
select * from t_product where id = 1;

-- 3. 热销榜 Top5
select id, product_name, sales from t_product where status = 1 order by sales desc, id asc limit 5;

-- 4. 我的购物车（购物车项 join 商品，带实时价格与库存）
select c.id, c.user_id, c.product_id, p.product_name, p.price, p.stock, c.quantity, c.checked
from t_cart_item c
         join t_product p on p.id = c.product_id
where c.user_id = 1;

-- 5. 加入购物车：命中唯一键 uk_user_product 时累加数量
insert into t_cart_item (user_id, product_id, quantity, checked)
values (1, 2, 1, 1) on duplicate key update quantity = quantity + 1;

-- 6. 修改购物车数量
update t_cart_item set quantity = 2 where id = 1 and user_id = 1;

-- 7. 扣减库存 + 累计销量（把库存判断写进 where，避免超卖）
update t_product set stock = stock - 2, sales = sales + 2 where id = 1 and stock >= 2;

-- 8. 我的订单（可追加状态过滤，按时间倒序）
select id, order_no, total_amount, pay_amount, status, create_time
from t_order
where user_id = 1 and status = 3
order by id desc
limit 0, 10;

-- 9. 订单详情聚合：订单 + 明细 + 支付 + 物流
select o.order_no, o.pay_amount, o.status, i.product_name, i.quantity, i.subtotal,
       pay.payment_no, pay.status as pay_status, l.tracking_no
from t_order o
         join t_order_item i on i.order_id = o.id
         left join t_payment pay on pay.order_id = o.id
         left join t_logistics l on l.order_id = o.id
where o.order_no = 'XD202612100900010001';

-- 10. 订单状态分组统计（管理端看板）
select status, count(*) as order_count, sum(pay_amount) as total_amount
from t_order
group by status
order by status;

-- 11. 商品评价列表（仅展示审核通过的评价）
select r.id, p.product_name, r.rating, r.content, r.create_time
from t_review r
         join t_product p on p.id = r.product_id
where r.product_id = 1 and r.status = 1
order by r.id desc;

-- 12. 商品下架（逻辑删除，保留历史订单关联）
update t_product set status = 0 where id = 7;
