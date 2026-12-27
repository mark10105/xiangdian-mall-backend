package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 支付记录实体（t_payment）
 * 与订单是 1:1（一个订单一条有效支付记录），支付状态：待支付 → 成功 / 失败 → 已退款
 */
@Data
@TableName("t_payment")
public class Payment {

    public static final Integer STATUS_WAIT = 0;
    public static final Integer STATUS_SUCCESS = 1;
    public static final Integer STATUS_FAIL = 2;
    public static final Integer STATUS_REFUND = 3;

    public static final Integer TYPE_ALIPAY = 1;
    public static final Integer TYPE_WECHAT = 2;
    public static final Integer TYPE_BALANCE = 3;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 支付流水号，唯一 */
    private String paymentNo;

    /** 外键 → t_order.id */
    private Long orderId;

    /** 1-支付宝 2-微信 3-余额 */
    private Integer payType;

    private BigDecimal payAmount;

    /** 0-待支付 1-成功 2-失败 3-已退款 */
    private Integer status;

    private LocalDateTime payTime;

    private LocalDateTime createTime;
}
