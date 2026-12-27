package com.xiangdian.mall.unit;

import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.entity.CartItem;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.mapper.CartItemMapper;
import com.xiangdian.mall.mapper.ProductMapper;
import com.xiangdian.mall.mapper.UserMapper;
import com.xiangdian.mall.service.impl.CartServiceImpl;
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
import java.util.Collections;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.*;

/**
 * 购物车服务单元测试
 * 重点验证：数量累加、库存前置校验、默认数量、非法参数兜底。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("CartServiceImpl 单元测试：加购 / 改数量 / 删除")
class CartServiceImplTest {

    @Mock
    private CartItemMapper cartItemMapper;

    @Mock
    private ProductMapper productMapper;

    @Mock
    private UserMapper userMapper;

    private CartServiceImpl cartService;

    @BeforeEach
    void setUp() {
        cartService = new CartServiceImpl();
        ReflectionTestUtils.setField(cartService, "baseMapper", cartItemMapper);
        ReflectionTestUtils.setField(cartService, "productMapper", productMapper);
        ReflectionTestUtils.setField(cartService, "userMapper", userMapper);
    }

    private User normalUser() {
        User u = new User();
        u.setId(1L);
        u.setUsername("zhangwei");
        u.setStatus(User.STATUS_NORMAL);
        return u;
    }

    private Product product(Long id, Integer stock, Integer status) {
        Product p = new Product();
        p.setId(id);
        p.setShopId(1L);
        p.setProductName("无线蓝牙耳机 Pro");
        p.setPrice(new BigDecimal("299.00"));
        p.setStock(stock);
        p.setStatus(status);
        return p;
    }

    private CartItem cartItem(Long id, Integer quantity) {
        CartItem c = new CartItem();
        c.setId(id);
        c.setUserId(1L);
        c.setProductId(1L);
        c.setQuantity(quantity);
        c.setChecked(1);
        return c;
    }

    @Test
    @DisplayName("加购失败：用户不存在返回 404")
    void add_userNotFound() {
        when(userMapper.selectById(9L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.add(9L, 1L, 1));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("加购失败：商品不存在返回 404")
    void add_productNotFound() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(99L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.add(1L, 99L, 1));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("加购失败：已下架商品不允许加入购物车")
    void add_productOffShelf() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(6L)).thenReturn(product(6L, 150, Product.STATUS_OFF));

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.add(1L, 6L, 1));
        assertEquals(500, e.getCode());
        assertTrue(e.getMessage().contains("下架"));
    }

    @Test
    @DisplayName("加购成功：首次加入，数量为 null 时默认 1 且默认勾选")
    void add_newItem() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(1L)).thenReturn(product(1L, 120, Product.STATUS_ON));
        when(cartItemMapper.selectOne(any(), anyBoolean())).thenReturn(null);
        when(cartItemMapper.insert(any(CartItem.class))).thenReturn(1);

        CartItem result = cartService.add(1L, 1L, null);

        assertEquals(1, result.getQuantity(), "数量为空时默认 1 件");
        assertEquals(1, result.getChecked(), "新加入的购物车项默认勾选");
        verify(cartItemMapper).insert(any(CartItem.class));
    }

    @Test
    @DisplayName("加购成功：同商品重复加入，数量累加而不是新增一行")
    void add_existingItemAccumulate() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(1L)).thenReturn(product(1L, 120, Product.STATUS_ON));
        when(cartItemMapper.selectOne(any(), anyBoolean())).thenReturn(cartItem(1L, 2));
        when(cartItemMapper.updateById(any(CartItem.class))).thenReturn(1);

        CartItem result = cartService.add(1L, 1L, 3);

        assertEquals(5, result.getQuantity());
        verify(cartItemMapper, never()).insert(any(CartItem.class));
        ArgumentCaptor<CartItem> captor = ArgumentCaptor.forClass(CartItem.class);
        verify(cartItemMapper).updateById(captor.capture());
        assertEquals(5, captor.getValue().getQuantity());
    }

    @Test
    @DisplayName("加购失败：累加后超过库存返回 1001")
    void add_accumulateOverStock() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(1L)).thenReturn(product(1L, 3, Product.STATUS_ON));
        when(cartItemMapper.selectOne(any(), anyBoolean())).thenReturn(cartItem(1L, 2));

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.add(1L, 1L, 2));
        assertEquals(1001, e.getCode());
        verify(cartItemMapper, never()).updateById(any(CartItem.class));
    }

    @Test
    @DisplayName("加购失败：首次加购数量就超过库存返回 1001，且不写库")
    void add_firstTimeOverStock() {
        when(userMapper.selectById(1L)).thenReturn(normalUser());
        when(productMapper.selectById(5L)).thenReturn(product(5L, 0, Product.STATUS_ON));
        when(cartItemMapper.selectOne(any(), anyBoolean())).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.add(1L, 5L, 1));
        assertEquals(1001, e.getCode());
        verify(cartItemMapper, never()).insert(any(CartItem.class));
    }

    @Test
    @DisplayName("修改数量成功：数量在库存范围内")
    void updateItem_success() {
        when(cartItemMapper.selectById(1L)).thenReturn(cartItem(1L, 2));
        when(productMapper.selectById(1L)).thenReturn(product(1L, 120, Product.STATUS_ON));
        when(cartItemMapper.updateById(any(CartItem.class))).thenReturn(1);

        assertTrue(cartService.updateItem(1L, 4, 1));
    }

    @Test
    @DisplayName("修改数量失败：购物车项不存在返回 404")
    void updateItem_notFound() {
        when(cartItemMapper.selectById(99L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.updateItem(99L, 1, 1));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("修改数量失败：超过库存返回 1001")
    void updateItem_overStock() {
        when(cartItemMapper.selectById(1L)).thenReturn(cartItem(1L, 2));
        when(productMapper.selectById(1L)).thenReturn(product(1L, 3, Product.STATUS_ON));

        BusinessException e = assertThrows(BusinessException.class, () -> cartService.updateItem(1L, 4, 1));
        assertEquals(1001, e.getCode());
    }

    @Test
    @DisplayName("只改勾选状态时不校验库存（不查商品表）")
    void updateItem_onlyChecked() {
        when(cartItemMapper.selectById(1L)).thenReturn(cartItem(1L, 2));
        when(cartItemMapper.updateById(any(CartItem.class))).thenReturn(1);

        assertTrue(cartService.updateItem(1L, null, 0));
        verify(productMapper, never()).selectById(any());
    }

    @Test
    @DisplayName("删除购物车项")
    void removeItem_success() {
        when(cartItemMapper.deleteById(1L)).thenReturn(1);
        assertTrue(cartService.removeItem(1L));
    }
}
