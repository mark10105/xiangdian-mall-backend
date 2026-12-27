package com.xiangdian.mall.integration;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.xiangdian.mall.entity.*;
import com.xiangdian.mall.mapper.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 核心业务流程集成测试：下单 → 支付 → 发货 → 确认收货 → 评价。
 * <p>
 * 一个用例串起 6 个接口、5 张表（订单 / 明细 / 支付 / 物流 / 评价）与前端看板统计接口，
 * 全链路走真实的 Controller、Service、Mapper 和 MySQL，任何一层出问题都会在断言处暴露。
 */
@DisplayName("集成测试：订单全链路（Controller→Service→Mapper→MySQL）")
class OrderFlowIntegrationTest extends BaseIntegrationTest {

    @Autowired private OrderMapper orderMapper;
    @Autowired private OrderItemMapper orderItemMapper;
    @Autowired private PaymentMapper paymentMapper;
    @Autowired private LogisticsMapper logisticsMapper;
    @Autowired private ProductMapper productMapper;
    @Autowired private CartItemMapper cartItemMapper;

    private Map<String, Object> orderBody(List<Long> cartItemIds, Long userCouponId) {
        Map<String, Object> body = new HashMap<>();
        body.put("userId", 1);
        body.put("cartItemIds", cartItemIds);
        body.put("receiverName", "张伟");
        body.put("receiverPhone", "13800138001");
        body.put("receiverAddress", "河南省濮阳市华龙区中原路 1 号");
        body.put("remark", "集成测试下单");
        if (userCouponId != null) {
            body.put("userCouponId", userCouponId);
        }
        return body;
    }

    @Test
    @DisplayName("完整链路：下单扣库存 → 支付 → 发货 → 收货 → 评价，库内数据逐层校验")
    void fullOrderLifecycle() throws Exception {
        // ---------- 1. 下单前：记录库存基线 ----------
        Product before1 = productMapper.selectById(1L);
        Product before2 = productMapper.selectById(2L);
        assertEquals(120, before1.getStock());
        assertEquals(200, before2.getStock());

        // ---------- 2. POST /api/orders：两件商品下单 ----------
        JsonNode created = postJson("/api/orders", orderBody(List.of(1L, 2L), null));
        assertSuccess(created);
        JsonNode orderNode = created.get("data").get("order");
        long orderId = orderNode.get("id").asLong();
        String orderNo = orderNode.get("orderNo").asText();

        assertTrue(orderNo.startsWith("XD"), "订单号应以 XD 开头：" + orderNo);
        assertEquals(0, orderNode.get("totalAmount").decimalValue().compareTo(new BigDecimal("727.00")));
        assertEquals(0, orderNode.get("payAmount").decimalValue().compareTo(new BigDecimal("727.00")));
        assertEquals(Order.STATUS_UNPAID, orderNode.get("status").asInt());
        assertEquals(2, created.get("data").get("items").size());

        // 数据库层校验：订单、明细、支付单三张表都已落库
        Order savedOrder = orderMapper.selectById(orderId);
        assertNotNull(savedOrder, "订单主表应有新记录");
        assertEquals("集成测试下单", savedOrder.getRemark());
        List<OrderItem> savedItems = orderItemMapper.selectList(
                Wrappers.<OrderItem>lambdaQuery().eq(OrderItem::getOrderId, orderId));
        assertEquals(2, savedItems.size());
        assertEquals("无线蓝牙耳机 Pro", savedItems.get(0).getProductName(), "明细保存下单时的商品名快照");
        Payment savedPayment = paymentMapper.selectOne(
                Wrappers.<Payment>lambdaQuery().eq(Payment::getOrderId, orderId));
        assertNotNull(savedPayment, "下单应同时生成待支付流水");
        assertEquals(Payment.STATUS_WAIT, savedPayment.getStatus());

        // 库存与购物车：扣减生效，已结算的购物车项被清空
        assertEquals(118, productMapper.selectById(1L).getStock());
        assertEquals(342, productMapper.selectById(1L).getSales());
        assertEquals(199, productMapper.selectById(2L).getStock());
        assertNull(cartItemMapper.selectById(1L), "已结算的购物车项应被删除");
        assertNull(cartItemMapper.selectById(2L));

        // ---------- 3. GET /api/orders/{orderNo}：详情聚合四段 ----------
        JsonNode detail = getJson("/api/orders/" + orderNo);
        assertSuccess(detail);
        assertEquals(2, detail.get("data").get("items").size());
        assertFalse(detail.get("data").get("payment").isNull());

        // ---------- 4. PUT /api/orders/{id}/pay：支付 ----------
        JsonNode paid = putParams("/api/orders/" + orderId + "/pay", "payType", "1");
        assertSuccess(paid);
        Order paidOrder = orderMapper.selectById(orderId);
        assertEquals(Order.STATUS_PAID, paidOrder.getStatus());
        assertNotNull(paidOrder.getPayTime(), "支付后应写入 pay_time");
        Payment paidPayment = paymentMapper.selectOne(
                Wrappers.<Payment>lambdaQuery().eq(Payment::getOrderId, orderId));
        assertEquals(Payment.STATUS_SUCCESS, paidPayment.getStatus());
        assertEquals(Payment.TYPE_ALIPAY, paidPayment.getPayType());

        // ---------- 5. 重复支付：状态机拦截 ----------
        JsonNode payAgain = putParams("/api/orders/" + orderId + "/pay", "payType", "1");
        assertCode(payAgain, 1002);

        // ---------- 6. PUT /api/orders/{id}/ship：发货生成物流单 ----------
        JsonNode shipped = putParams("/api/orders/" + orderId + "/ship",
                "company", "顺丰速运", "trackingNo", "SF20261227001");
        assertSuccess(shipped);
        assertEquals(Order.STATUS_SHIPPED, orderMapper.selectById(orderId).getStatus());
        Logistics logistics = logisticsMapper.selectOne(
                Wrappers.<Logistics>lambdaQuery().eq(Logistics::getOrderId, orderId));
        assertNotNull(logistics, "发货应写入物流单");
        assertEquals("SF20261227001", logistics.getTrackingNo());
        assertEquals(Logistics.STATUS_TRANSIT, logistics.getStatus());

        // ---------- 7. PUT /api/orders/{id}/confirm：确认收货 ----------
        JsonNode confirmed = putParams("/api/orders/" + orderId + "/confirm");
        assertSuccess(confirmed);
        assertEquals(Order.STATUS_FINISHED, orderMapper.selectById(orderId).getStatus());

        // ---------- 8. POST /api/reviews：已完成订单发表评价 ----------
        long orderItemId = savedItems.get(0).getId();
        Map<String, Object> reviewBody = new HashMap<>();
        reviewBody.put("orderItemId", orderItemId);
        reviewBody.put("rating", 5);
        reviewBody.put("content", "集成测试：降噪效果很好，续航也够用");
        JsonNode reviewed = postJson("/api/reviews", reviewBody);
        assertSuccess(reviewed);
        assertEquals(Review.STATUS_PUBLISHED, reviewed.get("data").get("status").asInt());
        assertEquals(orderItemId, reviewed.get("data").get("orderItemId").asLong());

        // 同一明细二次评价被拦截
        JsonNode reviewAgain = postJson("/api/reviews", reviewBody);
        assertCode(reviewAgain, 500);
        assertMessageContains(reviewAgain, "已评价过");

        // ---------- 9. GET /api/orders/stat/summary：看板统计（GROUP BY 自定义 SQL） ----------
        JsonNode stat = getJson("/api/orders/stat/summary");
        assertSuccess(stat);
        assertTrue(stat.get("data").isArray());
        assertTrue(stat.get("data").size() >= 5, "种子数据已有 5 种状态的订单分组");
    }

    @Test
    @DisplayName("使用满减券下单：优惠金额、实付金额与券状态同步落库")
    void createOrderWithCoupon() throws Exception {
        JsonNode created = postJson("/api/orders", orderBody(List.of(1L, 2L), 1L));
        assertSuccess(created);

        JsonNode orderNode = created.get("data").get("order");
        assertEquals(0, orderNode.get("discountAmount").decimalValue().compareTo(new BigDecimal("10.00")));
        assertEquals(0, orderNode.get("payAmount").decimalValue().compareTo(new BigDecimal("717.00")));

        UserCoupon used = null;
        for (UserCoupon uc : listCouponsViaMapper()) {
            if (uc.getId().equals(1L)) {
                used = uc;
            }
        }
        assertNotNull(used);
        assertEquals(UserCoupon.STATUS_USED, used.getStatus(), "下单后券应被核销");
        assertEquals(orderNode.get("id").asLong(), used.getOrderId());
        assertNotNull(used.getUseTime());
    }

    @Autowired private UserCouponMapper userCouponMapper;

    private List<UserCoupon> listCouponsViaMapper() {
        return userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery().eq(UserCoupon::getUserId, 1L));
    }

    @Test
    @DisplayName("取消订单：库存归还、优惠券退回、订单转已取消（多表写操作同一事务）")
    void cancelOrderRollbackStockAndCoupon() throws Exception {
        JsonNode created = postJson("/api/orders", orderBody(List.of(1L, 2L), 1L));
        long orderId = created.get("data").get("order").get("id").asLong();
        assertEquals(118, productMapper.selectById(1L).getStock());

        JsonNode canceled = putParams("/api/orders/" + orderId + "/cancel");
        assertSuccess(canceled);

        assertEquals(Order.STATUS_CANCELED, orderMapper.selectById(orderId).getStatus());
        assertEquals(120, productMapper.selectById(1L).getStock(), "取消后库存应归还");
        assertEquals(340, productMapper.selectById(1L).getSales(), "取消后销量应回退");
        UserCoupon back = userCouponMapper.selectById(1L);
        assertEquals(UserCoupon.STATUS_UNUSED, back.getStatus(), "取消后优惠券应退回未使用");
        assertNull(back.getOrderId(), "order_id 应被显式置空");
        assertNull(back.getUseTime());
    }

    @Test
    @DisplayName("发货 / 支付的状态机约束：未支付不能发货，已发货不能支付")
    void statusMachineGuards() throws Exception {
        JsonNode created = postJson("/api/orders", orderBody(List.of(2L), null));
        long orderId = created.get("data").get("order").get("id").asLong();

        JsonNode shipUnpaid = putParams("/api/orders/" + orderId + "/ship",
                "company", "顺丰速运", "trackingNo", "SF20261227002");
        assertCode(shipUnpaid, 1002);

        assertSuccess(putParams("/api/orders/" + orderId + "/pay", "payType", "2"));
        assertSuccess(putParams("/api/orders/" + orderId + "/ship",
                "company", "顺丰速运", "trackingNo", "SF20261227002"));

        JsonNode payAfterShip = putParams("/api/orders/" + orderId + "/pay", "payType", "2");
        assertCode(payAfterShip, 1002);

        JsonNode cancelShipped = putParams("/api/orders/" + orderId + "/cancel");
        assertCode(cancelShipped, 1002);
    }

    @Test
    @DisplayName("参数校验：缺少收货地址时被 @Valid 拦截，返回 400 而不是 500")
    void createOrderWithoutAddress() throws Exception {
        Map<String, Object> body = orderBody(List.of(1L), null);
        body.remove("receiverAddress");

        JsonNode response = postJson("/api/orders", body);

        assertCode(response, 400);
        assertMessageContains(response, "receiverAddress");
    }

    @Test
    @DisplayName("找不到订单：按不存在的订单号查询返回 404")
    void detailNotFound() throws Exception {
        JsonNode response = getJson("/api/orders/XD-NOT-EXIST");
        assertCode(response, 404);
    }
}
