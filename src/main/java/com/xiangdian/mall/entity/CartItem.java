package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 购物车项实体（t_cart_item）
 * 购物车不冗余商品信息，价格随商品实时变化，查询时联表取商品最新数据
 */
@Data
@TableName("t_cart_item")
public class CartItem {

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 外键 → t_user.id */
    private Long userId;

    /** 外键 → t_product.id */
    private Long productId;

    private Integer quantity;

    /** 1-勾选结算 0-未勾选 */
    private Integer checked;

    private LocalDateTime createTime;

    /* ------- 以下字段不落库，仅用于接收联表查询到的商品信息 ------- */

    @TableField(exist = false)
    private String productName;

    @TableField(exist = false)
    private BigDecimal price;

    @TableField(exist = false)
    private Integer stock;

    @TableField(exist = false)
    private String coverImg;

    @TableField(exist = false)
    private Integer productStatus;

    @TableField(exist = false)
    private BigDecimal subtotal;
}
