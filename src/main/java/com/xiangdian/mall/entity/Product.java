package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 商品实体（t_product）
 * 状态变化：上架 → 下架；库存、销量随下单与取消订单变化
 */
@Data
@TableName("t_product")
public class Product {

    public static final Integer STATUS_ON = 1;
    public static final Integer STATUS_OFF = 0;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 所属店铺，外键 → t_shop.id */
    private Long shopId;

    private String category;

    private String productName;

    private BigDecimal price;

    private Integer stock;

    private Integer sales;

    private String coverImg;

    private String description;

    /** 1-上架 0-下架 */
    private Integer status;

    private LocalDateTime createTime;

    private LocalDateTime updateTime;
}
