package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 商品评价实体（t_review）
 * 评价依附于订单明细（一次购买一条评价），状态：待审核 → 已发布 / 隐藏
 */
@Data
@TableName("t_review")
public class Review {

    public static final Integer STATUS_AUDITING = 0;
    public static final Integer STATUS_PUBLISHED = 1;
    public static final Integer STATUS_HIDDEN = 2;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /** 外键 → t_order_item.id */
    private Long orderItemId;

    /** 外键 → t_user.id */
    private Long userId;

    /** 外键 → t_product.id */
    private Long productId;

    /** 1~5 星 */
    private Integer rating;

    private String content;

    /** 图片地址，多张用逗号分隔 */
    private String images;

    /** 1-匿名 0-实名 */
    private Integer anonymous;

    /** 0-待审核 1-已发布 2-隐藏 */
    private Integer status;

    private LocalDateTime createTime;
}
