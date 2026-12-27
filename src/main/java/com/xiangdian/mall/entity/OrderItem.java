package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 订单明细实体（t_order_item）
 * 订单与商品是多对多关系，通过本表拆解为两个 1:N；
 * 冗余商品名称与下单价格，保证历史订单不受商品改价、下架影响
 */
@Data
@TableName("t_order_item")
public class OrderItem {

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 外键 → t_order.id */
    private Long orderId;

    /** 外键 → t_product.id */
    private Long productId;

    /** 下单时的商品名称快照 */
    private String productName;

    /** 下单时的单价快照 */
    private BigDecimal productPrice;

    private Integer quantity;

    /** 小计 = 单价 × 数量 */
    private BigDecimal subtotal;

    private LocalDateTime createTime;
}
