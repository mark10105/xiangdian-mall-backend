package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 优惠券模板实体（t_coupon）
 * 生命周期：创建 → 发放中 → 过期/停用；remain_count 反映剩余可领数量
 */
@Data
@TableName("t_coupon")
public class Coupon {

    public static final Integer TYPE_FULL_CUT = 1;
    public static final Integer TYPE_DISCOUNT = 2;

    public static final Integer STATUS_ENABLE = 1;
    public static final Integer STATUS_DISABLE = 0;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    private String couponName;

    /** 1-满减 2-折扣 */
    private Integer couponType;

    /** 使用门槛（满多少可用） */
    private BigDecimal thresholdAmount;

    /** 满减金额（满减券使用） */
    private BigDecimal discountAmount;

    /** 折扣率，如 0.90 表示九折（折扣券使用） */
    private BigDecimal discountRate;

    private LocalDateTime startTime;

    private LocalDateTime endTime;

    private Integer totalCount;

    private Integer remainCount;

    /** 1-启用 0-停用 */
    private Integer status;

    private LocalDateTime createTime;
}
