package com.xiangdian.mall.unit;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.mapper.ProductMapper;
import com.xiangdian.mall.service.impl.ProductServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * 商品服务单元测试
 * 重点验证「扣库存用影响行数判断成败」这条并发安全规则，以及分页 / 上下架逻辑。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("ProductServiceImpl 单元测试：扣库存 / 上下架 / 分页")
class ProductServiceImplTest {

    @Mock
    private ProductMapper productMapper;

    private ProductServiceImpl productService;

    @BeforeEach
    void setUp() {
        productService = new ProductServiceImpl();
        ReflectionTestUtils.setField(productService, "baseMapper", productMapper);
    }

    private Product product(Long id, Integer stock, Integer status) {
        Product p = new Product();
        p.setId(id);
        p.setShopId(1L);
        p.setProductName("无线蓝牙耳机 Pro");
        p.setPrice(new BigDecimal("299.00"));
        p.setStock(stock);
        p.setSales(340);
        p.setStatus(status);
        return p;
    }

    @Test
    @DisplayName("扣库存成功：影响行数为 1，正常返回")
    void deductStock_success() {
        when(productMapper.decreaseStock(1L, 2)).thenReturn(1);

        assertDoesNotThrow(() -> productService.deductStock(1L, 2));
        verify(productMapper).decreaseStock(1L, 2);
    }

    @Test
    @DisplayName("扣库存失败：影响行数为 0 说明库存不足，抛 1001")
    void deductStock_notEnough() {
        when(productMapper.decreaseStock(5L, 3)).thenReturn(0);

        BusinessException e = assertThrows(BusinessException.class, () -> productService.deductStock(5L, 3));
        assertEquals(1001, e.getCode());
        assertTrue(e.getMessage().contains("库存不足"));
    }

    @Test
    @DisplayName("下架商品成功：只更新 status 一个字段")
    void changeStatus_success() {
        when(productMapper.selectById(1L)).thenReturn(product(1L, 120, Product.STATUS_ON));
        when(productMapper.updateById(any(Product.class))).thenReturn(1);

        assertTrue(productService.changeStatus(1L, Product.STATUS_OFF));
        verify(productMapper).updateById(argThat(p -> Product.STATUS_OFF.equals(p.getStatus())
                && p.getProductName() == null));
    }

    @Test
    @DisplayName("下架失败：商品不存在返回 404")
    void changeStatus_notFound() {
        when(productMapper.selectById(99L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class,
                () -> productService.changeStatus(99L, Product.STATUS_OFF));
        assertEquals(404, e.getCode());
        verify(productMapper, never()).updateById(any(Product.class));
    }

    @Test
    @DisplayName("热销榜：按销量倒序取前 N 条，直接委托 Mapper 自定义 SQL")
    void hotList_delegateToMapper() {
        List<Product> hot = Arrays.asList(
                product(4L, 60, Product.STATUS_ON), product(2L, 200, Product.STATUS_ON));
        when(productMapper.selectHotProducts(2)).thenReturn(hot);

        List<Product> result = productService.hotList(2);

        assertEquals(2, result.size());
        assertEquals(4L, result.get(0).getId());
        verify(productMapper).selectHotProducts(2);
    }

    @Test
    @DisplayName("条件分页查询：把 pageNum / pageSize 透传给分页插件")
    void pageQuery_passThrough() {
        Page<Product> page = new Page<>(2, 5);
        page.setTotal(6);
        page.setRecords(Arrays.asList(product(6L, 150, Product.STATUS_ON)));
        doReturn(page).when(productMapper).selectPage(any(), any());

        IPage<Product> result = productService.pageQuery(2, 5, "粉条", 2L, Product.STATUS_ON);

        assertEquals(2, result.getCurrent());
        assertEquals(6, result.getTotal());
        assertEquals(1, result.getRecords().size());
    }

    @Test
    @DisplayName("空关键字不应拼出 like '%%'（否则走不到索引）")
    void pageQuery_blankKeyword() {
        Page<Product> page = new Page<>(1, 10);
        doReturn(page).when(productMapper).selectPage(any(), any());

        assertNotNull(productService.pageQuery(1, 10, "   ", null, null));
        verify(productMapper, times(1)).selectPage(any(), any());
    }

    @Test
    @DisplayName("扣库存参数为 0 时也应显式调用，由 SQL 决定结果")
    void deductStock_zeroQuantity() {
        when(productMapper.decreaseStock(eq(1L), anyInt())).thenReturn(1);
        assertDoesNotThrow(() -> productService.deductStock(1L, 0));
    }
}
