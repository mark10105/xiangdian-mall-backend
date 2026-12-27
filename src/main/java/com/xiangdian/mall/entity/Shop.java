package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 店铺实体（t_shop）
 * 一个用户可以开多家店铺，店铺状态：0-待审核 1-营业中 2-关闭
 */
@Data
@TableName("t_shop")
public class Shop {

    public static final Integer STATUS_AUDITING = 0;
    public static final Integer STATUS_OPEN = 1;
    public static final Integer STATUS_CLOSED = 2;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    private String shopName;

    /** 店主，外键 → t_user.id */
    private Long ownerId;

    private String logo;

    private String description;

    /** 店铺评分 0.0 ~ 5.0 */
    private BigDecimal rating;

    /** 0-待审核 1-营业中 2-关闭 */
    private Integer status;

    private LocalDateTime createTime;
}
