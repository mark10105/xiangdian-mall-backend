package com.xiangdian.mall.integration;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.xiangdian.mall.entity.CartItem;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.mapper.CartItemMapper;
import com.xiangdian.mall.mapper.OrderMapper;
import com.xiangdian.mall.mapper.ProductMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 事务回滚集成测试。
 * <p>
 * 场景：用户 2 的购物车里既有库存充足的商品 4（店铺 2），又有一条指向零库存商品 5 的项。
 * 按 Service 的代码顺序，商品 4 会先扣库存，随后商品 5 抛出库存不足，整个 @Transactional 方法回滚：
 * 已扣的库存、已写的订单/明细/支付单、已删的购物车项都必须"退回去"。
 * <p>
 * 这是单元测试（Mock 掉 Mapper）无法验证的部分：只有真实数据库 + 真实事务才能证明注解生效。
 */
@DisplayName("集成测试：下单事务回滚（@Transactional 实测）")
class OrderRollbackIntegrationTest extends BaseIntegrationTest {

    @Autowired private ProductMapper productMapper;
    @Autowired private CartItemMapper cartItemMapper;
    @Autowired private OrderMapper orderMapper;

    private Map<String, Object> orderBody(Long userId, String receiver, String phone, String address,
                                          List<Long> cartItemIds) {
        Map<String, Object> body = new HashMap<>();
        body.put("userId", userId);
        body.put("cartItemIds", cartItemIds);
        body.put("receiverName", receiver);
        body.put("receiverPhone", phone);
        body.put("receiverAddress", address);
        return body;
    }

    private Map<String, Object> liNaOrder(List<Long> cartItemIds) {
        return orderBody(2L, "李娜", "13900139002", "河南省郑州市金水区花园路 88 号", cartItemIds);
    }

    /** 直接在库里塞一条指向零库存商品的购物车项，模拟「商品被抢空」后在购物车留下的脏数据 */
    private Long insertZeroStockCartItem(Long userId) {
        CartItem item = new CartItem();
        item.setUserId(userId);
        item.setProductId(5L);
        item.setQuantity(1);
        item.setChecked(1);
        cartItemMapper.insert(item);
        return item.getId();
    }

    @Test
    @DisplayName("库存不足时整单回滚：已扣库存恢复、购物车项保留、订单未生成")
    void rollbackWhenSecondItemOutOfStock() throws Exception {
        Product before = productMapper.selectById(4L);
        assertEquals(60, before.getStock().intValue());
        assertEquals(780, before.getSales().intValue());
        long cartCountBefore = cartItemMapper.selectCount(null);
        long orderCountBefore = orderMapper.selectCount(null);

        Long badCartItemId = insertZeroStockCartItem(2L);

        // 购物车里 [商品 4 × 3, 商品 5 × 1]，两者同属店铺 2
        JsonNode response = postJson("/api/orders", liNaOrder(List.of(3L, badCartItemId)));

        assertCode(response, 1001);
        assertMessageContains(response, "库存不足");

        // ① 商品 4 的库存与销量完全没变（第一步扣减被回滚）
        Product after = productMapper.selectById(4L);
        assertEquals(before.getStock(), after.getStock(), "回滚后库存必须与提交前一致");
        assertEquals(before.getSales(), after.getSales(), "回滚后销量必须与提交前一致");

        // ② 购物车项没有被删掉（最后一步 deleteBatchIds 同样在事务内）
        assertEquals(cartCountBefore + 1, cartItemMapper.selectCount(null).intValue());
        assertNotNull(cartItemMapper.selectById(3L), "已结算的购物车项应随事务回滚恢复");
        assertNotNull(cartItemMapper.selectById(badCartItemId));

        // ③ 数据库里没有新增订单 —— 证明写操作全部撤销
        assertEquals(orderCountBefore, orderMapper.selectCount(null).intValue());
    }

    @Test
    @DisplayName("剔除零库存商品后重新下单成功：库存才真正扣减（对照组）")
    void successAfterRemovingBadItem() throws Exception {
        Long badCartItemId = insertZeroStockCartItem(2L);
        assertCode(postJson("/api/orders", liNaOrder(List.of(3L, badCartItemId))), 1001);

        cartItemMapper.deleteById(badCartItemId);

        JsonNode ok = postJson("/api/orders", liNaOrder(List.of(3L)));
        assertSuccess(ok);
        Product after = productMapper.selectById(4L);
        assertEquals(57, after.getStock().intValue(), "成功路径下库存才扣减 3 件");
        assertEquals(783, after.getSales().intValue());
        assertNull(cartItemMapper.selectById(3L));
    }

    @Test
    @DisplayName("加购零库存商品直接被拦截：不会产生任何数据")
    void addZeroStockProductBlocked() throws Exception {
        long cartCountBefore = cartItemMapper.selectCount(Wrappers.<CartItem>lambdaQuery()
                .eq(CartItem::getProductId, 5L));

        JsonNode response = postJson("/api/cart?userId=1&productId=5&quantity=1", null);

        assertCode(response, 1001);
        assertEquals(cartCountBefore, cartItemMapper.selectCount(Wrappers.<CartItem>lambdaQuery()
                .eq(CartItem::getProductId, 5L)).intValue());
    }
}
