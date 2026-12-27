package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.dto.CreateOrderDTO;
import com.xiangdian.mall.dto.OrderDetailVO;
import com.xiangdian.mall.entity.*;
import com.xiangdian.mall.mapper.*;
import com.xiangdian.mall.service.OrderService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.annotation.Resource;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

/**
 * 订单业务实现：本类的 createOrder / cancel 涉及多表写入，必须放在同一个事务中
 */
@Slf4j
@Service
public class OrderServiceImpl extends ServiceImpl<OrderMapper, Order> implements OrderService {

    private static final DateTimeFormatter ORDER_NO_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    @Resource
    private OrderItemMapper orderItemMapper;

    @Resource
    private PaymentMapper paymentMapper;

    @Resource
    private LogisticsMapper logisticsMapper;

    @Resource
    private CartItemMapper cartItemMapper;

    @Resource
    private ProductMapper productMapper;

    @Resource
    private UserMapper userMapper;

    @Resource
    private CouponMapper couponMapper;

    @Resource
    private UserCouponMapper userCouponMapper;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public OrderDetailVO createOrder(CreateOrderDTO dto) {
        // 1. 校验用户
        User user = userMapper.selectById(dto.getUserId());
        if (user == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "用户不存在");
        }
        if (User.STATUS_DISABLED.equals(user.getStatus())) {
            throw new BusinessException(ResultCode.ACCOUNT_DISABLED);
        }

        // 2. 取出参与结算的购物车项
        List<CartItem> cartItems = cartItemMapper.selectBatchIds(dto.getCartItemIds());
        cartItems.removeIf(c -> !dto.getUserId().equals(c.getUserId()));
        if (cartItems.isEmpty()) {
            throw new BusinessException(ResultCode.PARAM_ERROR.getCode(), "购物车中未找到待结算商品");
        }

        // 3. 逐项校验商品、扣减库存（扣减失败说明并发下已被抢完）
        Long shopId = null;
        BigDecimal totalAmount = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();
        for (CartItem cart : cartItems) {
            Product product = productMapper.selectById(cart.getProductId());
            if (product == null) {
                throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "商品不存在：" + cart.getProductId());
            }
            if (!Product.STATUS_ON.equals(product.getStatus())) {
                throw new BusinessException(ResultCode.BUSINESS_ERROR.getCode(), "商品已下架：" + product.getProductName());
            }
            if (!product.getShopId().equals(shopId) && shopId != null) {
                throw new BusinessException(ResultCode.BUSINESS_ERROR.getCode(), "不同店铺的商品需分开下单");
            }
            shopId = product.getShopId();
            if (product.getStock() < cart.getQuantity()) {
                throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
            }
            int rows = productMapper.decreaseStock(product.getId(), cart.getQuantity());
            if (rows == 0) {
                throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
            }

            OrderItem item = new OrderItem();
            item.setProductId(product.getId());
            item.setProductName(product.getProductName());
            item.setProductPrice(product.getPrice());
            item.setQuantity(cart.getQuantity());
            item.setSubtotal(product.getPrice().multiply(BigDecimal.valueOf(cart.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP));
            orderItems.add(item);
            totalAmount = totalAmount.add(item.getSubtotal());
        }

        // 4. 计算优惠
        BigDecimal discountAmount = BigDecimal.ZERO;
        UserCoupon userCoupon = null;
        if (dto.getUserCouponId() != null) {
            userCoupon = userCouponMapper.selectById(dto.getUserCouponId());
            if (userCoupon == null || !dto.getUserId().equals(userCoupon.getUserId())) {
                throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE);
            }
            if (!UserCoupon.STATUS_UNUSED.equals(userCoupon.getStatus())) {
                throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "优惠券已使用或已过期");
            }
            Coupon coupon = couponMapper.selectById(userCoupon.getCouponId());
            LocalDateTime now = LocalDateTime.now();
            if (coupon == null || !Coupon.STATUS_ENABLE.equals(coupon.getStatus())
                    || now.isBefore(coupon.getStartTime()) || now.isAfter(coupon.getEndTime())) {
                throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "优惠券不在有效期内");
            }
            if (totalAmount.compareTo(coupon.getThresholdAmount()) < 0) {
                throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(),
                        "订单金额未达到使用门槛 " + coupon.getThresholdAmount() + " 元");
            }
            if (Coupon.TYPE_FULL_CUT.equals(coupon.getCouponType())) {
                discountAmount = coupon.getDiscountAmount();
            } else {
                discountAmount = totalAmount.multiply(BigDecimal.ONE.subtract(coupon.getDiscountRate()))
                        .setScale(2, RoundingMode.HALF_UP);
            }
            if (discountAmount.compareTo(totalAmount) > 0) {
                discountAmount = totalAmount;
            }
        }
        BigDecimal payAmount = totalAmount.subtract(discountAmount).setScale(2, RoundingMode.HALF_UP);

        // 5. 写订单主表
        Order order = new Order();
        order.setOrderNo(generateOrderNo());
        order.setUserId(dto.getUserId());
        order.setShopId(shopId);
        order.setTotalAmount(totalAmount);
        order.setDiscountAmount(discountAmount);
        order.setPayAmount(payAmount);
        order.setStatus(Order.STATUS_UNPAID);
        order.setReceiverName(dto.getReceiverName());
        order.setReceiverPhone(dto.getReceiverPhone());
        order.setReceiverAddress(dto.getReceiverAddress());
        order.setRemark(dto.getRemark());
        save(order);

        // 6. 写订单明细
        for (OrderItem item : orderItems) {
            item.setOrderId(order.getId());
            orderItemMapper.insert(item);
        }

        // 7. 生成待支付流水
        Payment payment = new Payment();
        payment.setPaymentNo("PAY" + order.getOrderNo());
        payment.setOrderId(order.getId());
        payment.setPayType(0);
        payment.setPayAmount(payAmount);
        payment.setStatus(Payment.STATUS_WAIT);
        paymentMapper.insert(payment);

        // 8. 核销优惠券
        if (userCoupon != null) {
            userCoupon.setStatus(UserCoupon.STATUS_USED);
            userCoupon.setOrderId(order.getId());
            userCoupon.setUseTime(LocalDateTime.now());
            userCouponMapper.updateById(userCoupon);
        }

        // 9. 清理已结算的购物车项
        cartItemMapper.deleteBatchIds(dto.getCartItemIds());

        log.info("下单成功，订单号：{}，实付：{}", order.getOrderNo(), payAmount);
        OrderDetailVO vo = new OrderDetailVO();
        vo.setOrder(order);
        vo.setItems(orderItems);
        vo.setPayment(payment);
        return vo;
    }

    @Override
    public OrderDetailVO detailByOrderNo(String orderNo) {
        Order order = getOne(Wrappers.<Order>lambdaQuery().eq(Order::getOrderNo, orderNo), false);
        if (order == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单不存在");
        }
        OrderDetailVO vo = new OrderDetailVO();
        vo.setOrder(order);
        vo.setItems(orderItemMapper.selectList(Wrappers.<OrderItem>lambdaQuery()
                .eq(OrderItem::getOrderId, order.getId())));
        vo.setPayment(paymentMapper.selectOne(Wrappers.<Payment>lambdaQuery()
                .eq(Payment::getOrderId, order.getId()).last("limit 1")));
        vo.setLogistics(logisticsMapper.selectOne(Wrappers.<Logistics>lambdaQuery()
                .eq(Logistics::getOrderId, order.getId()).last("limit 1")));
        return vo;
    }

    @Override
    public IPage<Order> pageByUser(Long userId, Integer status, long pageNum, long pageSize) {
        return page(new Page<>(pageNum, pageSize), Wrappers.<Order>lambdaQuery()
                .eq(Order::getUserId, userId)
                .eq(status != null, Order::getStatus, status)
                .orderByDesc(Order::getId));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean pay(Long orderId, Integer payType) {
        Order order = getById(orderId);
        if (order == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单不存在");
        }
        if (!Order.STATUS_UNPAID.equals(order.getStatus())) {
            throw new BusinessException(ResultCode.ORDER_STATUS_ERROR);
        }
        Order update = new Order();
        update.setId(orderId);
        update.setStatus(Order.STATUS_PAID);
        update.setPayTime(LocalDateTime.now());
        updateById(update);

        Payment payment = paymentMapper.selectOne(Wrappers.<Payment>lambdaQuery()
                .eq(Payment::getOrderId, orderId).last("limit 1"));
        if (payment != null) {
            payment.setStatus(Payment.STATUS_SUCCESS);
            payment.setPayType(payType == null ? Payment.TYPE_ALIPAY : payType);
            payment.setPayTime(LocalDateTime.now());
            paymentMapper.updateById(payment);
        }
        return true;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean ship(Long orderId, String company, String trackingNo) {
        Order order = getById(orderId);
        if (order == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单不存在");
        }
        if (!Order.STATUS_PAID.equals(order.getStatus())) {
            throw new BusinessException(ResultCode.ORDER_STATUS_ERROR.getCode(), "只有已支付订单可以发货");
        }
        Order update = new Order();
        update.setId(orderId);
        update.setStatus(Order.STATUS_SHIPPED);
        updateById(update);

        Logistics logistics = new Logistics();
        logistics.setOrderId(orderId);
        logistics.setLogisticsCompany(company);
        logistics.setTrackingNo(trackingNo);
        logistics.setStatus(Logistics.STATUS_TRANSIT);
        logisticsMapper.insert(logistics);
        return true;
    }

    @Override
    public boolean confirm(Long orderId) {
        Order order = getById(orderId);
        if (order == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单不存在");
        }
        if (!Order.STATUS_SHIPPED.equals(order.getStatus())) {
            throw new BusinessException(ResultCode.ORDER_STATUS_ERROR.getCode(), "只有已发货订单可以确认收货");
        }
        Order update = new Order();
        update.setId(orderId);
        update.setStatus(Order.STATUS_FINISHED);
        updateById(update);
        return true;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean cancel(Long orderId) {
        Order order = getById(orderId);
        if (order == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "订单不存在");
        }
        if (!Order.STATUS_UNPAID.equals(order.getStatus())) {
            throw new BusinessException(ResultCode.ORDER_STATUS_ERROR.getCode(), "只有待支付订单可以取消");
        }
        Order update = new Order();
        update.setId(orderId);
        update.setStatus(Order.STATUS_CANCELED);
        updateById(update);

        // 库存回滚
        List<OrderItem> items = orderItemMapper.selectList(Wrappers.<OrderItem>lambdaQuery()
                .eq(OrderItem::getOrderId, orderId));
        for (OrderItem item : items) {
            productMapper.increaseStock(item.getProductId(), item.getQuantity());
        }
        // 优惠券退回
        UserCoupon userCoupon = userCouponMapper.selectOne(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getOrderId, orderId).last("limit 1"));
        if (userCoupon != null) {
            // 用 UpdateWrapper 才能把 order_id、use_time 显式置空
            userCouponMapper.update(null, Wrappers.<UserCoupon>lambdaUpdate()
                    .set(UserCoupon::getStatus, UserCoupon.STATUS_UNUSED)
                    .set(UserCoupon::getOrderId, null)
                    .set(UserCoupon::getUseTime, null)
                    .eq(UserCoupon::getId, userCoupon.getId()));
        }
        return true;
    }

    @Override
    public List<Map<String, Object>> statByStatus() {
        return baseMapper.statAmountByStatus();
    }

    /**
     * 订单号：秒级时间戳 + 4 位随机数，配合唯一索引保证不重复
     */
    private String generateOrderNo() {
        return "XD" + LocalDateTime.now().format(ORDER_NO_FMT)
                + String.format("%04d", ThreadLocalRandom.current().nextInt(10000));
    }
}
