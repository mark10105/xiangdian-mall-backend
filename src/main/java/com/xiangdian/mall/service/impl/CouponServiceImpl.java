package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.entity.Coupon;
import com.xiangdian.mall.entity.UserCoupon;
import com.xiangdian.mall.mapper.CouponMapper;
import com.xiangdian.mall.mapper.UserCouponMapper;
import com.xiangdian.mall.service.CouponService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.annotation.Resource;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CouponServiceImpl extends ServiceImpl<CouponMapper, Coupon> implements CouponService {

    @Resource
    private UserCouponMapper userCouponMapper;

    @Override
    public List<Coupon> listAvailable() {
        LocalDateTime now = LocalDateTime.now();
        return list(Wrappers.<Coupon>lambdaQuery()
                .eq(Coupon::getStatus, Coupon.STATUS_ENABLE)
                .gt(Coupon::getRemainCount, 0)
                .le(Coupon::getStartTime, now)
                .ge(Coupon::getEndTime, now)
                .orderByAsc(Coupon::getThresholdAmount));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public UserCoupon receive(Long userId, Long couponId) {
        Coupon coupon = getById(couponId);
        if (coupon == null || !Coupon.STATUS_ENABLE.equals(coupon.getStatus())) {
            throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "优惠券不存在或已停用");
        }
        LocalDateTime now = LocalDateTime.now();
        if (now.isBefore(coupon.getStartTime()) || now.isAfter(coupon.getEndTime())) {
            throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "优惠券不在领取时间内");
        }
        long received = userCouponMapper.selectCount(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .eq(UserCoupon::getCouponId, couponId));
        if (received > 0) {
            throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "每人限领一张");
        }
        // 原子扣减，返回 0 表示已被领完
        if (baseMapper.decreaseRemainCount(couponId) == 0) {
            throw new BusinessException(ResultCode.COUPON_NOT_AVAILABLE.getCode(), "优惠券已领完");
        }
        UserCoupon userCoupon = new UserCoupon();
        userCoupon.setUserId(userId);
        userCoupon.setCouponId(couponId);
        userCoupon.setStatus(UserCoupon.STATUS_UNUSED);
        userCoupon.setReceiveTime(now);
        userCouponMapper.insert(userCoupon);
        return userCoupon;
    }

    @Override
    public List<UserCoupon> listByUser(Long userId) {
        List<UserCoupon> list = userCouponMapper.selectList(Wrappers.<UserCoupon>lambdaQuery()
                .eq(UserCoupon::getUserId, userId)
                .orderByDesc(UserCoupon::getId));
        if (list.isEmpty()) {
            return Collections.emptyList();
        }
        List<Long> couponIds = list.stream().map(UserCoupon::getCouponId).collect(Collectors.toList());
        Map<Long, Coupon> couponMap = listByIds(couponIds).stream()
                .collect(Collectors.toMap(Coupon::getId, Function.identity(), (a, b) -> a));
        for (UserCoupon uc : list) {
            Coupon c = couponMap.get(uc.getCouponId());
            if (c != null) {
                uc.setCouponName(c.getCouponName());
                uc.setThresholdAmount(c.getThresholdAmount());
                uc.setDiscountAmount(c.getDiscountAmount());
            }
        }
        return list;
    }
}
