package com.xiangdian.mall.controller;

import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.entity.CartItem;
import com.xiangdian.mall.service.CartService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;
import java.util.List;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    @Resource
    private CartService cartService;

    /** 加入购物车 */
    @PostMapping
    public Result<CartItem> add(@RequestParam Long userId,
                                @RequestParam Long productId,
                                @RequestParam(defaultValue = "1") Integer quantity) {
        return Result.success("已加入购物车", cartService.add(userId, productId, quantity));
    }

    /** 我的购物车（含商品价格、库存、小计） */
    @GetMapping("/{userId}")
    public Result<List<CartItem>> list(@PathVariable Long userId) {
        return Result.success(cartService.listByUser(userId));
    }

    /** 修改数量 / 勾选状态 */
    @PutMapping("/{id}")
    public Result<Boolean> update(@PathVariable Long id,
                                  @RequestParam(required = false) Integer quantity,
                                  @RequestParam(required = false) Integer checked) {
        return Result.success(cartService.updateItem(id, quantity, checked));
    }

    /** 删除购物车项 */
    @DeleteMapping("/{id}")
    public Result<Boolean> remove(@PathVariable Long id) {
        return Result.success(cartService.removeItem(id));
    }
}
