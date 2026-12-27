package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.entity.Coupon;
import com.xiangdian.mall.entity.UserCoupon;

import java.util.List;

public interface CouponService extends IService<Coupon> {

    /** 可领取的优惠券列表 */
    List<Coupon> listAvailable();

    /** 领券：校验时间、剩余数量、是否重复领取，并原子扣减剩余数量 */
    UserCoupon receive(Long userId, Long couponId);

    /** 我的优惠券（含券面信息） */
    List<UserCoupon> listByUser(Long userId);
}
