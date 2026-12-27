package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.entity.Order;
import com.xiangdian.mall.entity.OrderItem;
import com.xiangdian.mall.entity.Review;
import com.xiangdian.mall.mapper.OrderItemMapper;
import com.xiangdian.mall.mapper.OrderMapper;
import com.xiangdian.mall.mapper.ReviewMapper;
import com.xiangdian.mall.service.ReviewService;
import org.springframework.stereotype.Service;

import javax.annotation.Resource;
import java.time.LocalDateTime;

@Service
public class ReviewServiceImpl extends ServiceImpl<ReviewMapper, Review> implements ReviewService {

    @Resource
    private OrderItemMapper orderItemMapper;

    @Resource
    private OrderMapper orderMapper;

    @Override
    public Review addReview(Review review) {
        OrderItem item = orderItemMapper.selectById(review.getOrderItemId());
        if (item == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单明细不存在");
        }
        Order order = orderMapper.selectById(item.getOrderId());
        if (order == null || !Order.STATUS_FINISHED.equals(order.getStatus())) {
            throw new BusinessException(ResultCode.BUSINESS_ERROR.getCode(), "订单完成后才能评价");
        }
        long exists = count(Wrappers.<Review>lambdaQuery().eq(Review::getOrderItemId, review.getOrderItemId()));
        if (exists > 0) {
            throw new BusinessException(ResultCode.BUSINESS_ERROR.getCode(), "该商品已评价过");
        }
        review.setUserId(order.getUserId());
        review.setProductId(item.getProductId());
        review.setStatus(Review.STATUS_PUBLISHED);
        review.setCreateTime(LocalDateTime.now());
        save(review);
        return review;
    }

    @Override
    public IPage<Review> pageByProduct(Long productId, long pageNum, long pageSize) {
        return page(new Page<>(pageNum, pageSize), Wrappers.<Review>lambdaQuery()
                .eq(Review::getProductId, productId)
                .eq(Review::getStatus, Review.STATUS_PUBLISHED)
                .orderByDesc(Review::getId));
    }

    @Override
    public boolean audit(Long reviewId, Integer status) {
        Review review = getById(reviewId);
        if (review == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "评价不存在");
        }
        Review update = new Review();
        update.setId(reviewId);
        update.setStatus(status);
        return updateById(update);
    }
}
