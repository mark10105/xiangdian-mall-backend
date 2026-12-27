package com.xiangdian.mall.unit;

import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.dto.CreateOrderDTO;
import com.xiangdian.mall.dto.OrderDetailVO;
import com.xiangdian.mall.entity.*;
import com.xiangdian.mall.mapper.*;
import com.xiangdian.mall.service.impl.OrderServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

/**
 * 订单服务单元测试（本系统最核心的业务类）
 * 覆盖：下单参数校验、库存扣减、跨店校验、优惠券计算、状态机迁移、取消回滚。
 * 9 个依赖全部 Mock，测试不需要数据库，单类可在毫秒级完成。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("OrderServiceImpl 单元测试：下单 / 支付 / 发货 / 收货 / 取消")
class OrderServiceImplTest {

    @Mock private OrderMapper orderMapper;
    @Mock private OrderItemMapper orderItemMapper;
    @Mock private PaymentMapper paymentMapper;
    @Mock private LogisticsMapper logisticsMapper;
    @Mock private CartItemMapper cartItemMapper;
    @Mock private ProductMapper productMapper;
    @Mock private UserMapper userMapper;
    @Mock private CouponMapper couponMapper;
    @Mock private UserCouponMapper userCouponMapper;

    private OrderServiceImpl orderService;

    @BeforeEach
    void setUp() {
        orderService = new OrderServiceImpl();
        ReflectionTestUtils.setField(orderService, "baseMapper", orderMapper);
        ReflectionTestUtils.setField(orderService, "orderItemMapper", orderItemMapper);
        ReflectionTestUtils.setField(orderService, "paymentMapper", paymentMapper);
        ReflectionTestUtils.setField(orderService, "logisticsMapper", logisticsMapper);
        ReflectionTestUtils.setField(orderService, "cartItemMapper", cartItemMapper);
        ReflectionTestUtils.setField(orderService, "productMapper", productMapper);
        ReflectionTestUtils.setField(orderService, "userMapper", userMapper);
        ReflectionTestUtils.setField(orderService, "couponMapper", couponMapper);
        ReflectionTestUtils.setField(orderService, "userCouponMapper", userCouponMapper);

        // 插入订单时模拟数据库自增主键回填
        doAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(100L);
            return 1;
        }).when(orderMapper).insert(any(Order.class));
        doAnswer(inv -> 1).when(orderItemMapper).insert(any(OrderItem.class));
        doAnswer(inv -> 1).when(paymentMapper).insert(any(Payment.class));
    }

    /* ---------------- 测试数据构造 ---------------- */

    private User normalUser() {
        User u = new User();
        u.setId(1L);
        u.setUsername("zhangwei");
        u.setNickname("张伟");
        u.setStatus(User.STATUS_NORMAL);
        return u;
    }

    private Product product(Long id, Long shopId, String name, String price, Integer stock, Integer status) {
        Product p = new Product();
        p.setId(id);
        p.setShopId(shopId);
        p.setProductName(name);
        p.setPrice(new BigDecimal(price));
        p.setStock(stock);
        p.setSales(340);
        p.setStatus(status);
        return p;
    }

    private CartItem cart(Long id, Long productId, Integer quantity) {
        CartItem c = new CartItem();
        c.setId(id);
        c.setUserId(1L);
        c.setProductId(productId);
        c.setQuantity(quantity);
        c.setChecked(1);
        return c;
    }

    private CreateOrderDTO dto(Long... cartItemIds) {
        CreateOrderDTO d = new CreateOrderDTO();
        d.setUserId(1L);
        d.setCartItemIds(Arrays.asList(cartItemIds));
        d.setReceiverName("张伟");
        d.setReceiverPhone("13800138001");
        d.setReceiverAddress("河南省濮阳市华龙区中原路 1 号");
        return d;
    }

    /** 标准双商品场景：耳机 299×2 + 充电宝 129×1 = 727.00，同属店铺 1 */
    private void arrangeTwoItemScenario() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Arrays.asList(cart(1L, 1L, 2), cart(2L, 2L, 1))));
        when(productMapper.selectById(1L)).thenReturn(
                product(1L, 1L, "无线蓝牙耳机 Pro", "299.00", 120, Product.STATUS_ON));
        when(productMapper.selectById(2L)).thenReturn(
                product(2L, 1L, "便携充电宝 20000mAh", "129.00", 200, Product.STATUS_ON));
        when(productMapper.decreaseStock(anyLong(), anyInt())).thenReturn(1);
        when(cartItemMapper.deleteBatchIds(any())).thenReturn(2);
    }

    /* ---------------- 下单：参数与依赖校验 ---------------- */

    @Test
    @DisplayName("下单失败：用户不存在返回 404")
    void createOrder_userNotFound() {
        when(userMapper.selectById(1L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L)));
        assertEquals(404, e.getCode());
        assertEquals("用户不存在", e.getMessage());
    }

    @Test
    @DisplayName("下单失败：账号被禁用返回 1005")
    void createOrder_userDisabled() {
        User disabled = normalUser();
        disabled.setStatus(User.STATUS_DISABLED);
        when(userMapper.selectById(1L)).thenReturn(disabled);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L)));
        assertEquals(1005, e.getCode());
        verify(orderMapper, never()).insert(any(Order.class));
    }

    @Test
    @DisplayName("下单失败：购物车里没有属于当前用户的项返回 400")
    void createOrder_emptyCartAfterFilter() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        CartItem others = cart(3L, 4L, 3);
        others.setUserId(2L);
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Collections.singletonList(others)));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(3L)));
        assertEquals(400, e.getCode());
        assertTrue(e.getMessage().contains("购物车中未找到待结算商品"));
    }

    @Test
    @DisplayName("下单失败：商品已被删除返回 404")
    void createOrder_productNotFound() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Collections.singletonList(cart(1L, 88L, 1))));
        when(productMapper.selectById(88L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L)));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("下单失败：商品已下架返回 500，并在消息里指出具体商品")
    void createOrder_productOffShelf() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Collections.singletonList(cart(1L, 6L, 1))));
        when(productMapper.selectById(6L)).thenReturn(
                product(6L, 2L, "手工红薯粉条 2 斤", "25.80", 150, Product.STATUS_OFF));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L)));
        assertEquals(500, e.getCode());
        assertTrue(e.getMessage().contains("手工红薯粉条"));
    }

    @Test
    @DisplayName("下单失败：一笔订单包含两个店铺的商品返回 500")
    void createOrder_crossShop() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Arrays.asList(cart(1L, 1L, 1), cart(3L, 4L, 1))));
        when(productMapper.selectById(1L)).thenReturn(
                product(1L, 1L, "无线蓝牙耳机 Pro", "299.00", 120, Product.STATUS_ON));
        when(productMapper.selectById(4L)).thenReturn(
                product(4L, 2L, "农家散养土鸡蛋", "49.90", 60, Product.STATUS_ON));
        when(productMapper.decreaseStock(anyLong(), anyInt())).thenReturn(1);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L, 3L)));
        assertEquals(500, e.getCode());
        assertTrue(e.getMessage().contains("不同店铺"));
    }

    @Test
    @DisplayName("下单失败：库存不足返回 1001，且不会去扣库存")
    void createOrder_stockNotEnough() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any())).thenReturn(new ArrayList<>(Collections.singletonList(cart(1L, 5L, 1))));
        when(productMapper.selectById(5L)).thenReturn(
                product(5L, 2L, "云南高山土蜂蜜 500g", "89.00", 0, Product.STATUS_ON));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L)));
        assertEquals(1001, e.getCode());
        verify(productMapper, never()).decreaseStock(anyLong(), anyInt());
    }

    @Test
    @DisplayName("下单失败：查询有库存但并发下扣减返回 0 行，同样抛 1001（防超卖）")
    void createOrder_decreaseStockReturnZero() {
        arrangeTwoItemScenario();
        when(productMapper.decreaseStock(anyLong(), anyInt())).thenReturn(0);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(dto(1L, 2L)));
        assertEquals(1001, e.getCode());
        verify(orderMapper, never()).insert(any(Order.class));
    }

    /* ---------------- 下单：成功路径 ---------------- */

    @Test
    @DisplayName("下单成功：金额、明细快照、支付单、清空购物车一次性完成")
    void createOrder_success() {
        arrangeTwoItemScenario();

        OrderDetailVO vo = orderService.createOrder(dto(1L, 2L));

        assertEquals(new BigDecimal("727.00"), vo.getOrder().getTotalAmount());
        assertEquals(0, vo.getOrder().getDiscountAmount().compareTo(new BigDecimal("0.00")),
                "未使用优惠券时优惠金额应为 0");
        assertEquals(new BigDecimal("727.00"), vo.getOrder().getPayAmount());
        assertEquals(Order.STATUS_UNPAID, vo.getOrder().getStatus());
        assertEquals(1L, vo.getOrder().getShopId());
        assertTrue(vo.getOrder().getOrderNo().startsWith("XD"));

        assertEquals(2, vo.getItems().size());
        assertEquals("无线蓝牙耳机 Pro", vo.getItems().get(0).getProductName());
        assertEquals(new BigDecimal("598.00"), vo.getItems().get(0).getSubtotal());
        verify(productMapper).decreaseStock(1L, 2);
        verify(productMapper).decreaseStock(2L, 1);

        assertEquals(Payment.STATUS_WAIT, vo.getPayment().getStatus());
        assertEquals("PAY" + vo.getOrder().getOrderNo(), vo.getPayment().getPaymentNo());
        assertEquals(new BigDecimal("727.00"), vo.getPayment().getPayAmount());

        verify(orderItemMapper, times(2)).insert(any(OrderItem.class));
        verify(cartItemMapper).deleteBatchIds(Arrays.asList(1L, 2L));
    }

    @Test
    @DisplayName("下单成功：满减券抵扣 10 元，并核销优惠券")
    void createOrder_withFullCutCoupon() {
        arrangeTwoItemScenario();
        CreateOrderDTO d = dto(1L, 2L);
        d.setUserCouponId(1L);
        when(userCouponMapper.selectById(1L)).thenReturn(userCoupon(1L, 1L, 1L, UserCoupon.STATUS_UNUSED));
        when(couponMapper.selectById(1L)).thenReturn(fullCutCoupon(1L, "满 100 减 10", "100.00", "10.00"));
        when(userCouponMapper.updateById(any(UserCoupon.class))).thenReturn(1);

        OrderDetailVO vo = orderService.createOrder(d);

        assertEquals(new BigDecimal("10.00"), vo.getOrder().getDiscountAmount());
        assertEquals(new BigDecimal("717.00"), vo.getOrder().getPayAmount());
        ArgumentCaptor<UserCoupon> captor = ArgumentCaptor.forClass(UserCoupon.class);
        verify(userCouponMapper).updateById(captor.capture());
        assertEquals(UserCoupon.STATUS_USED, captor.getValue().getStatus());
        assertEquals(100L, captor.getValue().getOrderId());
        assertNotNull(captor.getValue().getUseTime());
    }

    @Test
    @DisplayName("下单成功：9 折券按比例计算优惠（727.00 × 10% = 72.70）")
    void createOrder_withDiscountRateCoupon() {
        arrangeTwoItemScenario();
        CreateOrderDTO d = dto(1L, 2L);
        d.setUserCouponId(4L);
        when(userCouponMapper.selectById(4L)).thenReturn(userCoupon(4L, 1L, 3L, UserCoupon.STATUS_UNUSED));
        Coupon nineOff = fullCutCoupon(3L, "全场 9 折券", "50.00", "0.00");
        nineOff.setCouponType(Coupon.TYPE_DISCOUNT);
        nineOff.setDiscountAmount(null);
        nineOff.setDiscountRate(new BigDecimal("0.90"));
        when(couponMapper.selectById(3L)).thenReturn(nineOff);
        when(userCouponMapper.updateById(any(UserCoupon.class))).thenReturn(1);

        OrderDetailVO vo = orderService.createOrder(d);

        assertEquals(new BigDecimal("72.70"), vo.getOrder().getDiscountAmount());
        assertEquals(new BigDecimal("654.30"), vo.getOrder().getPayAmount());
    }

    @Test
    @DisplayName("下单失败：券不属于该用户返回 1003")
    void createOrder_couponOfOtherUser() {
        arrangeTwoItemScenario();
        CreateOrderDTO d = dto(1L, 2L);
        d.setUserCouponId(3L);
        when(userCouponMapper.selectById(3L)).thenReturn(userCoupon(3L, 2L, 1L, UserCoupon.STATUS_UNUSED));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(d));
        assertEquals(1003, e.getCode());
    }

    @Test
    @DisplayName("下单失败：券已使用返回 1003")
    void createOrder_couponUsed() {
        arrangeTwoItemScenario();
        CreateOrderDTO d = dto(1L, 2L);
        d.setUserCouponId(2L);
        when(userCouponMapper.selectById(2L)).thenReturn(userCoupon(2L, 1L, 2L, UserCoupon.STATUS_USED));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(d));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("已使用或已过期"));
    }

    @Test
    @DisplayName("下单失败：券已过期（模板已结束）返回 1003")
    void createOrder_couponExpired() {
        arrangeTwoItemScenario();
        CreateOrderDTO d = dto(1L, 2L);
        d.setUserCouponId(1L);
        when(userCouponMapper.selectById(1L)).thenReturn(userCoupon(1L, 1L, 1L, UserCoupon.STATUS_UNUSED));
        Coupon expired = fullCutCoupon(1L, "满 100 减 10", "100.00", "10.00");
        expired.setEndTime(LocalDateTime.now().minusDays(1));
        when(couponMapper.selectById(1L)).thenReturn(expired);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(d));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("不在有效期内"));
    }

    @Test
    @DisplayName("下单失败：未达到满减门槛返回 1003，消息中带出门槛金额")
    void createOrder_couponThresholdNotReached() {
        // 只结算购物车里的充电宝：129.00 元，未达到「满 300 减 50」的门槛
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(cartItemMapper.selectBatchIds(any()))
                .thenReturn(new ArrayList<>(Collections.singletonList(cart(2L, 2L, 1))));
        when(productMapper.selectById(2L)).thenReturn(
                product(2L, 1L, "便携充电宝 20000mAh", "129.00", 200, Product.STATUS_ON));
        when(productMapper.decreaseStock(anyLong(), anyInt())).thenReturn(1);
        CreateOrderDTO d = dto(2L);
        d.setUserCouponId(2L);
        when(userCouponMapper.selectById(2L)).thenReturn(userCoupon(2L, 1L, 2L, UserCoupon.STATUS_UNUSED));
        when(couponMapper.selectById(2L)).thenReturn(fullCutCoupon(2L, "满 300 减 50", "300.00", "50.00"));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.createOrder(d));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("300.00"));
        verify(orderMapper, never()).insert(any(Order.class));
    }

    /* ---------------- 查询 ---------------- */

    @Test
    @DisplayName("订单详情：订单不存在返回 404")
    void detail_orderNotFound() {
        when(orderMapper.selectOne(any(), anyBoolean())).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class,
                () -> orderService.detailByOrderNo("XD-NOT-EXIST"));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("订单详情：聚合订单 + 明细 + 支付 + 物流四段数据")
    void detail_success() {
        Order order = new Order();
        order.setId(1L);
        order.setOrderNo("XD202612100900010001");
        order.setStatus(Order.STATUS_FINISHED);
        when(orderMapper.selectOne(any(), anyBoolean())).thenReturn(order);
        when(orderItemMapper.selectList(any())).thenReturn(Collections.singletonList(new OrderItem()));
        when(paymentMapper.selectOne(any())).thenReturn(new Payment());
        when(logisticsMapper.selectOne(any())).thenReturn(new Logistics());

        OrderDetailVO vo = orderService.detailByOrderNo("XD202612100900010001");

        assertEquals("XD202612100900010001", vo.getOrder().getOrderNo());
        assertEquals(1, vo.getItems().size());
        assertNotNull(vo.getPayment());
        assertNotNull(vo.getLogistics());
    }

    /* ---------------- 状态机：支付 / 发货 / 收货 / 取消 ---------------- */

    @Test
    @DisplayName("支付成功：订单转已支付，同时更新支付单")
    void pay_success() {
        when(orderMapper.selectById(1L)).thenReturn(order(1L, Order.STATUS_UNPAID));
        when(orderMapper.updateById(any(Order.class))).thenReturn(1);
        when(paymentMapper.selectOne(any())).thenReturn(payment(Payment.STATUS_WAIT));

        assertTrue(orderService.pay(1L, Payment.TYPE_ALIPAY));

        ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
        verify(orderMapper).updateById(orderCaptor.capture());
        assertEquals(Order.STATUS_PAID, orderCaptor.getValue().getStatus());
        assertNotNull(orderCaptor.getValue().getPayTime());

        ArgumentCaptor<Payment> payCaptor = ArgumentCaptor.forClass(Payment.class);
        verify(paymentMapper).updateById(payCaptor.capture());
        assertEquals(Payment.STATUS_SUCCESS, payCaptor.getValue().getStatus());
        assertEquals(Payment.TYPE_ALIPAY, payCaptor.getValue().getPayType());
    }

    @Test
    @DisplayName("支付失败：重复支付（已支付订单）返回 1002")
    void pay_alreadyPaid() {
        when(orderMapper.selectById(1L)).thenReturn(order(1L, Order.STATUS_PAID));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.pay(1L, 1));
        assertEquals(1002, e.getCode());
        verify(paymentMapper, never()).updateById(any(Payment.class));
    }

    @Test
    @DisplayName("支付失败：订单不存在返回 404")
    void pay_orderNotFound() {
        when(orderMapper.selectById(99L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.pay(99L, 1));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("发货成功：订单转已发货并写入物流单")
    void ship_success() {
        when(orderMapper.selectById(2L)).thenReturn(order(2L, Order.STATUS_PAID));
        when(orderMapper.updateById(any(Order.class))).thenReturn(1);
        when(logisticsMapper.insert(any(Logistics.class))).thenReturn(1);

        assertTrue(orderService.ship(2L, "顺丰速运", "SF1234567890123"));

        ArgumentCaptor<Logistics> captor = ArgumentCaptor.forClass(Logistics.class);
        verify(logisticsMapper).insert(captor.capture());
        assertEquals("SF1234567890123", captor.getValue().getTrackingNo());
        assertEquals(Logistics.STATUS_TRANSIT, captor.getValue().getStatus());
    }

    @Test
    @DisplayName("发货失败：未支付订单不能发货，返回 1002")
    void ship_unpaid() {
        when(orderMapper.selectById(3L)).thenReturn(order(3L, Order.STATUS_UNPAID));

        BusinessException e = assertThrows(BusinessException.class,
                () -> orderService.ship(3L, "顺丰速运", "SF001"));
        assertEquals(1002, e.getCode());
        verify(logisticsMapper, never()).insert(any(Logistics.class));
    }

    @Test
    @DisplayName("确认收货成功：已发货 → 已完成")
    void confirm_success() {
        when(orderMapper.selectById(2L)).thenReturn(order(2L, Order.STATUS_SHIPPED));
        when(orderMapper.updateById(any(Order.class))).thenReturn(1);

        assertTrue(orderService.confirm(2L));
        verify(orderMapper).updateById(argThat(o -> Order.STATUS_FINISHED.equals(o.getStatus())));
    }

    @Test
    @DisplayName("确认收货失败：未发货订单返回 1002")
    void confirm_notShipped() {
        when(orderMapper.selectById(1L)).thenReturn(order(1L, Order.STATUS_PAID));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.confirm(1L));
        assertEquals(1002, e.getCode());
    }

    @Test
    @DisplayName("取消订单成功：库存归还 + 优惠券退回（order_id / use_time 置空）")
    void cancel_success() {
        when(orderMapper.selectById(6L)).thenReturn(order(6L, Order.STATUS_UNPAID));
        when(orderMapper.updateById(any(Order.class))).thenReturn(1);
        OrderItem item = new OrderItem();
        item.setProductId(1L);
        item.setQuantity(2);
        when(orderItemMapper.selectList(any())).thenReturn(Collections.singletonList(item));
        when(productMapper.increaseStock(1L, 2)).thenReturn(1);
        when(userCouponMapper.selectOne(any())).thenReturn(userCoupon(2L, 1L, 1L, UserCoupon.STATUS_USED));
        when(userCouponMapper.update(any(), any())).thenReturn(1);

        assertTrue(orderService.cancel(6L));

        verify(productMapper).increaseStock(1L, 2);
        verify(orderMapper).updateById(argThat(o -> Order.STATUS_CANCELED.equals(o.getStatus())));
        verify(userCouponMapper).update(isNull(), any());
    }

    @Test
    @DisplayName("取消失败：已支付订单不允许取消返回 1002")
    void cancel_paidOrder() {
        when(orderMapper.selectById(1L)).thenReturn(order(1L, Order.STATUS_PAID));

        BusinessException e = assertThrows(BusinessException.class, () -> orderService.cancel(1L));
        assertEquals(1002, e.getCode());
        verify(productMapper, never()).increaseStock(anyLong(), anyInt());
    }

    @Test
    @DisplayName("订单看板：按状态分组的统计直接走 Mapper 自定义 SQL")
    void statByStatus_delegate() {
        List<java.util.Map<String, Object>> stat = Collections.singletonList(
                Collections.singletonMap("status", 0));
        when(orderMapper.statAmountByStatus()).thenReturn(stat);

        assertEquals(1, orderService.statByStatus().size());
        verify(orderMapper).statAmountByStatus();
    }

    /* ---------------- 辅助构造 ---------------- */

    private Order order(Long id, Integer status) {
        Order o = new Order();
        o.setId(id);
        o.setOrderNo("XD20261210090001" + id);
        o.setUserId(1L);
        o.setShopId(1L);
        o.setStatus(status);
        o.setPayAmount(new BigDecimal("727.00"));
        return o;
    }

    private Payment payment(Integer status) {
        Payment p = new Payment();
        p.setId(1L);
        p.setOrderId(1L);
        p.setStatus(status);
        return p;
    }

    private UserCoupon userCoupon(Long id, Long userId, Long couponId, Integer status) {
        UserCoupon uc = new UserCoupon();
        uc.setId(id);
        uc.setUserId(userId);
        uc.setCouponId(couponId);
        uc.setStatus(status);
        return uc;
    }

    private Coupon fullCutCoupon(Long id, String name, String threshold, String discount) {
        Coupon c = new Coupon();
        c.setId(id);
        c.setCouponName(name);
        c.setCouponType(Coupon.TYPE_FULL_CUT);
        c.setStatus(Coupon.STATUS_ENABLE);
        c.setThresholdAmount(new BigDecimal(threshold));
        c.setDiscountAmount(new BigDecimal(discount));
        c.setStartTime(LocalDateTime.now().minusDays(10));
        c.setEndTime(LocalDateTime.now().plusDays(10));
        c.setRemainCount(100);
        return c;
    }
}
