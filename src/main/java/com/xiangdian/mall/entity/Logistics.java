package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 物流实体（t_logistics）
 * 与订单 1:1；状态：待揽收 → 运输中 → 派送中 → 已签收
 */
@Data
@TableName("t_logistics")
public class Logistics {

    public static final Integer STATUS_WAIT_PICK = 0;
    public static final Integer STATUS_TRANSIT = 1;
    public static final Integer STATUS_DELIVERING = 2;
    public static final Integer STATUS_SIGNED = 3;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 外键 → t_order.id，唯一，保证一单一物流 */
    private Long orderId;

    private String logisticsCompany;

    private String trackingNo;

    private String receiverCity;

    /** 0-待揽收 1-运输中 2-派送中 3-已签收 */
    private Integer status;

    private LocalDateTime createTime;

    private LocalDateTime updateTime;
}
