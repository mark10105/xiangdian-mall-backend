package com.xiangdian.mall.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.xiangdian.mall.entity.UserCoupon;
import com.xiangdian.mall.mapper.CouponMapper;
import com.xiangdian.mall.mapper.UserCouponMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 优惠券集成测试：领券中心 → 领券（原子扣减剩余数量）→ 下单核销 → 门槛校验。
 * <p>
 * 该链路同时涉及 t_coupon（模板，剩余数量递减）与 t_user_coupon（用户券，状态变更），
 * 是「优惠券」这一多对多关系在实际业务中最容易出现数据不一致的地方。
 * <p>
 * 种子数据说明：用户 4（陈强）只领过一张已过期的 9 折券，因此可以用它演示「新领 → 核销」的完整过程。
 */
@DisplayName("集成测试：优惠券领取与核销")
class CouponIntegrationTest extends BaseIntegrationTest {

    @Autowired private CouponMapper couponMapper;
    @Autowired private UserCouponMapper userCouponMapper;

    @Test
    @DisplayName("领券中心：只返回启用、有剩余且在有效期内的券，按门槛升序")
    void availableCoupons() throws Exception {
        JsonNode response = getJson("/api/coupons");
        assertSuccess(response);
        assertEquals(3, response.get("data").size(), "三张种子券都在有效期内");
        // 排序规则：按门槛金额升序，门槛最低的券排最前（9 折券 50 < 满100减10 < 满300减50）
        assertEquals("全场 9 折券", response.get("data").get(0).get("couponName").asText());
        assertEquals("满 100 减 10", response.get("data").get(1).get("couponName").asText());
    }

    @Test
    @DisplayName("领券成功：剩余数量 -1 并生成用户券；重复领取被拦截（每人限领一张）")
    void receiveCoupon() throws Exception {
        int remainBefore = couponMapper.selectById(1L).getRemainCount();

        JsonNode received = postJson("/api/coupons/1/receive?userId=4", null);
        assertSuccess(received);
        assertEquals(UserCoupon.STATUS_UNUSED, received.get("data").get("status").asInt());

        assertEquals(remainBefore - 1, couponMapper.selectById(1L).getRemainCount().intValue(),
                "领券应原子扣减模板剩余数量");
        Long ucId = received.get("data").get("id").asLong();
        assertEquals(4L, userCouponMapper.selectById(ucId).getUserId());

        JsonNode again = postJson("/api/coupons/1/receive?userId=4", null);
        assertCode(again, 1003);
        assertMessageContains(again, "每人限领一张");
    }

    @Test
    @DisplayName("用券下单：199.00 元未达 300 元门槛被拒绝，换成满 100 减 10 则成功")
    void useCouponInOrder() throws Exception {
        // 用户 4 的购物车里是商品 3（智能运动手环 199.00 × 1）
        JsonNode c1 = postJson("/api/coupons/1/receive?userId=4", null);
        JsonNode c2 = postJson("/api/coupons/2/receive?userId=4", null);
        assertSuccess(c1);
        assertSuccess(c2);

        // 用「满 300 减 50」→ 未达门槛
        JsonNode tooLow = postJson("/api/orders", orderBody(4L, c2.get("data").get("id").asLong()));
        assertCode(tooLow, 1003);
        assertMessageContains(tooLow, "300");

        // 用「满 100 减 10」→ 下单成功：199.00 - 10.00 = 189.00
        JsonNode ok = postJson("/api/orders", orderBody(4L, c1.get("data").get("id").asLong()));
        assertSuccess(ok);
        JsonNode order = ok.get("data").get("order");
        assertEquals(0, order.get("totalAmount").decimalValue().compareTo(new BigDecimal("199.00")));
        assertEquals(0, order.get("discountAmount").decimalValue().compareTo(new BigDecimal("10.00")));
        assertEquals(0, order.get("payAmount").decimalValue().compareTo(new BigDecimal("189.00")));

        UserCoupon used = userCouponMapper.selectById(c1.get("data").get("id").asLong());
        assertEquals(UserCoupon.STATUS_USED, used.getStatus(), "下单后用户券应被核销");
        assertEquals(order.get("id").asLong(), used.getOrderId());
        assertNotNull(used.getUseTime());
    }

    @Test
    @DisplayName("我的优惠券：联表返回券名与门槛，区分未使用 / 已使用 / 已过期")
    void myCoupons() throws Exception {
        JsonNode response = getJson("/api/coupons/user/1");
        assertSuccess(response);
        List<JsonNode> list = new ArrayList<>();
        response.get("data").forEach(list::add);
        assertEquals(2, list.size(), "用户 1 领过两张券");
        assertTrue(list.stream().anyMatch(n -> "满 100 减 10".equals(n.get("couponName").asText())),
                "券名应通过联表补齐，供前端直接展示");
    }

    private Map<String, Object> orderBody(Long userId, Long userCouponId) {
        Map<String, Object> body = new HashMap<>();
        body.put("userId", userId);
        body.put("cartItemIds", List.of(4L));
        body.put("receiverName", "陈强");
        body.put("receiverPhone", "13600136004");
        body.put("receiverAddress", "河南省洛阳市洛龙区开元大道 5 号");
        body.put("userCouponId", userCouponId);
        return body;
    }
}
