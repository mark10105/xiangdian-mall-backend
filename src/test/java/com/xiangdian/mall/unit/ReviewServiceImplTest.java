package com.xiangdian.mall.unit;

import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.entity.Order;
import com.xiangdian.mall.entity.OrderItem;
import com.xiangdian.mall.entity.Review;
import com.xiangdian.mall.mapper.OrderItemMapper;
import com.xiangdian.mall.mapper.OrderMapper;
import com.xiangdian.mall.mapper.ReviewMapper;
import com.xiangdian.mall.service.impl.ReviewServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * 评价服务单元测试
 * 重点验证「订单完成后才能评价」「一条订单明细只能评价一次」两条业务规则。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("ReviewServiceImpl 单元测试：发表评价 / 审核")
class ReviewServiceImplTest {

    @Mock
    private ReviewMapper reviewMapper;

    @Mock
    private OrderItemMapper orderItemMapper;

    @Mock
    private OrderMapper orderMapper;

    private ReviewServiceImpl reviewService;

    @BeforeEach
    void setUp() {
        reviewService = new ReviewServiceImpl();
        ReflectionTestUtils.setField(reviewService, "baseMapper", reviewMapper);
        ReflectionTestUtils.setField(reviewService, "orderItemMapper", orderItemMapper);
        ReflectionTestUtils.setField(reviewService, "orderMapper", orderMapper);
    }

    private Review review(Long orderItemId) {
        Review r = new Review();
        r.setOrderItemId(orderItemId);
        r.setRating(5);
        r.setContent("降噪效果超出预期");
        return r;
    }

    private OrderItem orderItem(Long id, Long orderId, Long productId) {
        OrderItem i = new OrderItem();
        i.setId(id);
        i.setOrderId(orderId);
        i.setProductId(productId);
        i.setProductName("无线蓝牙耳机 Pro");
        return i;
    }

    private Order order(Integer status) {
        Order o = new Order();
        o.setId(1L);
        o.setUserId(1L);
        o.setStatus(status);
        return o;
    }

    @Test
    @DisplayName("评价成功：自动补齐 userId / productId，状态置为已发布")
    void addReview_success() {
        when(orderItemMapper.selectById(101L)).thenReturn(orderItem(101L, 1L, 1L));
        when(orderMapper.selectById(1L)).thenReturn(order(Order.STATUS_FINISHED));
        when(reviewMapper.selectCount(any())).thenReturn(0L);
        when(reviewMapper.insert(any(Review.class))).thenReturn(1);

        Review result = reviewService.addReview(review(101L));

        assertEquals(1L, result.getUserId());
        assertEquals(1L, result.getProductId());
        assertEquals(Review.STATUS_PUBLISHED, result.getStatus());
        assertNotNull(result.getCreateTime());
    }

    @Test
    @DisplayName("评价失败：订单明细不存在返回 404")
    void addReview_itemNotFound() {
        when(orderItemMapper.selectById(999L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class,
                () -> reviewService.addReview(review(999L)));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("评价失败：订单未完成（待支付 / 已发货）不允许评价")
    void addReview_orderNotFinished() {
        when(orderItemMapper.selectById(101L)).thenReturn(orderItem(101L, 1L, 1L));
        when(orderMapper.selectById(1L)).thenReturn(order(Order.STATUS_SHIPPED));

        BusinessException e = assertThrows(BusinessException.class,
                () -> reviewService.addReview(review(101L)));
        assertEquals(500, e.getCode());
        assertTrue(e.getMessage().contains("订单完成后才能评价"));
        verify(reviewMapper, never()).insert(any(Review.class));
    }

    @Test
    @DisplayName("评价失败：同一条订单明细重复评价被拦截")
    void addReview_duplicate() {
        when(orderItemMapper.selectById(101L)).thenReturn(orderItem(101L, 1L, 1L));
        when(orderMapper.selectById(1L)).thenReturn(order(Order.STATUS_FINISHED));
        when(reviewMapper.selectCount(any())).thenReturn(1L);

        BusinessException e = assertThrows(BusinessException.class,
                () -> reviewService.addReview(review(101L)));
        assertEquals(500, e.getCode());
        assertTrue(e.getMessage().contains("该商品已评价过"));
        verify(reviewMapper, never()).insert(any(Review.class));
    }

    @Test
    @DisplayName("审核评价成功：状态改为隐藏")
    void audit_success() {
        Review exist = review(101L);
        exist.setId(1L);
        when(reviewMapper.selectById(1L)).thenReturn(exist);
        when(reviewMapper.updateById(any(Review.class))).thenReturn(1);

        assertTrue(reviewService.audit(1L, Review.STATUS_HIDDEN));
        verify(reviewMapper).updateById(argThat(r -> Review.STATUS_HIDDEN.equals(r.getStatus())));
    }

    @Test
    @DisplayName("审核评价失败：评价不存在返回 404")
    void audit_notFound() {
        when(reviewMapper.selectById(9L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class,
                () -> reviewService.audit(9L, Review.STATUS_PUBLISHED));
        assertEquals(404, e.getCode());
    }
}
