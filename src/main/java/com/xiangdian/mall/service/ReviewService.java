package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.entity.Review;

public interface ReviewService extends IService<Review> {

    /** 新增评价：同一订单明细只允许评价一次，且订单必须已完成 */
    Review addReview(Review review);

    /** 商品评价分页（只展示已发布） */
    IPage<Review> pageByProduct(Long productId, long pageNum, long pageSize);

    /** 审核：0-待审核 1-发布 2-隐藏 */
    boolean audit(Long reviewId, Integer status);
}
