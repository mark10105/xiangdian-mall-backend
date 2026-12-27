package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.StringUtils;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.mapper.ProductMapper;
import com.xiangdian.mall.service.ProductService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ProductServiceImpl extends ServiceImpl<ProductMapper, Product> implements ProductService {

    @Override
    public IPage<Product> pageQuery(long pageNum, long pageSize, String keyword, Long shopId, Integer status) {
        LambdaQueryWrapper<Product> wrapper = Wrappers.<Product>lambdaQuery()
                .eq(shopId != null, Product::getShopId, shopId)
                .eq(status != null, Product::getStatus, status)
                .like(StringUtils.isNotBlank(keyword), Product::getProductName, keyword)
                .orderByDesc(Product::getId);
        return page(new Page<>(pageNum, pageSize), wrapper);
    }

    @Override
    public boolean changeStatus(Long productId, Integer status) {
        Product product = getById(productId);
        if (product == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "商品不存在");
        }
        Product update = new Product();
        update.setId(productId);
        update.setStatus(status);
        return updateById(update);
    }

    @Override
    public List<Product> hotList(int limit) {
        return baseMapper.selectHotProducts(limit);
    }

    @Override
    public void deductStock(Long productId, Integer quantity) {
        // 影响行数为 0 说明库存不足，直接抛异常触发事务回滚
        int rows = baseMapper.decreaseStock(productId, quantity);
        if (rows == 0) {
            throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
        }
    }
}
