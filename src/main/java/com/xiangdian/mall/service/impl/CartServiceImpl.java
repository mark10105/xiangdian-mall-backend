package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.entity.CartItem;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.mapper.CartItemMapper;
import com.xiangdian.mall.mapper.ProductMapper;
import com.xiangdian.mall.mapper.UserMapper;
import com.xiangdian.mall.service.CartService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.annotation.Resource;
import java.util.List;

@Service
public class CartServiceImpl extends ServiceImpl<CartItemMapper, CartItem> implements CartService {

    @Resource
    private ProductMapper productMapper;

    @Resource
    private UserMapper userMapper;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CartItem add(Long userId, Long productId, Integer quantity) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "用户不存在");
        }
        Product product = productMapper.selectById(productId);
        if (product == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "商品不存在");
        }
        if (!Product.STATUS_ON.equals(product.getStatus())) {
            throw new BusinessException(ResultCode.BUSINESS_ERROR.getCode(), "商品已下架");
        }
        int qty = quantity == null || quantity <= 0 ? 1 : quantity;

        CartItem exist = getOne(Wrappers.<CartItem>lambdaQuery()
                .eq(CartItem::getUserId, userId)
                .eq(CartItem::getProductId, productId), false);
        if (exist != null) {
            int newQty = exist.getQuantity() + qty;
            if (newQty > product.getStock()) {
                throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
            }
            exist.setQuantity(newQty);
            updateById(exist);
            return exist;
        }
        if (qty > product.getStock()) {
            throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
        }
        CartItem item = new CartItem();
        item.setUserId(userId);
        item.setProductId(productId);
        item.setQuantity(qty);
        item.setChecked(1);
        save(item);
        return item;
    }

    @Override
    public List<CartItem> listByUser(Long userId) {
        return baseMapper.selectDetailByUserId(userId);
    }

    @Override
    public boolean updateItem(Long cartItemId, Integer quantity, Integer checked) {
        CartItem item = getById(cartItemId);
        if (item == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "购物车项不存在");
        }
        CartItem update = new CartItem();
        update.setId(cartItemId);
        update.setQuantity(quantity);
        update.setChecked(checked);
        if (quantity != null) {
            Product product = productMapper.selectById(item.getProductId());
            if (product != null && quantity > product.getStock()) {
                throw new BusinessException(ResultCode.STOCK_NOT_ENOUGH);
            }
        }
        return updateById(update);
    }

    @Override
    public boolean removeItem(Long cartItemId) {
        return removeById(cartItemId);
    }
}
