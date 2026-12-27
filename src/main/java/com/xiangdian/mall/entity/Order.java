package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 订单实体（t_order）
 * 生命周期：待支付 → 已支付 → 已发货 → 已完成；异常分支：已取消 / 已退款
 */
@Data
@TableName("t_order")
public class Order {

    public static final Integer STATUS_UNPAID = 0;
    public static final Integer STATUS_PAID = 1;
    public static final Integer STATUS_SHIPPED = 2;
    public static final Integer STATUS_FINISHED = 3;
    public static final Integer STATUS_CANCELED = 4;
    public static final Integer STATUS_REFUNDED = 5;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 业务主键：订单号，唯一索引，对外暴露使用 */
    private String orderNo;

    /** 外键 → t_user.id，一个用户多笔订单（1:N） */
    private Long userId;

    /** 外键 → t_shop.id，订单按店铺拆单 */
    private Long shopId;

    /** 商品总额 */
    private BigDecimal totalAmount;

    /** 优惠金额 */
    private BigDecimal discountAmount;

    /** 实付金额 = 商品总额 - 优惠金额 */
    private BigDecimal payAmount;

    /** 0-待支付 1-已支付 2-已发货 3-已完成 4-已取消 5-已退款 */
    private Integer status;

    private String receiverName;

    private String receiverPhone;

    private String receiverAddress;

    private String remark;

    private LocalDateTime createTime;

    private LocalDateTime payTime;

    private LocalDateTime updateTime;
}
