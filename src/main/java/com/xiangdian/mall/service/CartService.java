package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.entity.CartItem;

import java.util.List;

public interface CartService extends IService<CartItem> {

    /** 加入购物车：已存在则累加数量 */
    CartItem add(Long userId, Long productId, Integer quantity);

    /** 查询购物车（联表取商品价格与库存） */
    List<CartItem> listByUser(Long userId);

    /** 修改数量与勾选状态 */
    boolean updateItem(Long cartItemId, Integer quantity, Integer checked);

    /** 删除购物车项 */
    boolean removeItem(Long cartItemId);
}
