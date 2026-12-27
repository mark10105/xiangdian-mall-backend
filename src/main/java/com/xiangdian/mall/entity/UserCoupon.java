package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 用户优惠券实体（t_user_coupon）
 * 解决「用户—优惠券」多对多关系；状态：未使用 → 已使用 / 已过期
 */
@Data
@TableName("t_user_coupon")
public class UserCoupon {

    public static final Integer STATUS_UNUSED = 0;
    public static final Integer STATUS_USED = 1;
    public static final Integer STATUS_EXPIRED = 2;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 外键 → t_user.id */
    private Long userId;

    /** 外键 → t_coupon.id */
    private Long couponId;

    /** 使用该券的订单，外键 → t_order.id，未使用为 null */
    private Long orderId;

    /** 0-未使用 1-已使用 2-已过期 */
    private Integer status;

    private LocalDateTime receiveTime;

    private LocalDateTime useTime;

    /* ------- 联表展示用，不落库 ------- */
    @TableField(exist = false)
    private String couponName;

    @TableField(exist = false)
    private BigDecimal thresholdAmount;

    @TableField(exist = false)
    private BigDecimal discountAmount;
}
