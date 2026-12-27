package com.xiangdian.mall.controller;

import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.entity.Coupon;
import com.xiangdian.mall.entity.UserCoupon;
import com.xiangdian.mall.service.CouponService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;
import java.util.List;

@RestController
@RequestMapping("/api/coupons")
public class CouponController {

    @Resource
    private CouponService couponService;

    /** 可领取的优惠券 */
    @GetMapping
    public Result<List<Coupon>> available() {
        return Result.success(couponService.listAvailable());
    }

    /** 领取优惠券 */
    @PostMapping("/{couponId}/receive")
    public Result<UserCoupon> receive(@PathVariable Long couponId, @RequestParam Long userId) {
        return Result.success("领取成功", couponService.receive(userId, couponId));
    }

    /** 我的优惠券 */
    @GetMapping("/user/{userId}")
    public Result<List<UserCoupon>> listByUser(@PathVariable Long userId) {
        return Result.success(couponService.listByUser(userId));
    }

    /** 新建优惠券（运营后台） */
    @PostMapping
    public Result<Coupon> create(@RequestBody Coupon coupon) {
        couponService.save(coupon);
        return Result.success("创建成功", coupon);
    }
}
