package com.xiangdian.mall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.xiangdian.mall.entity.Coupon;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface CouponMapper extends BaseMapper<Coupon> {

    /**
     * 领券时原子扣减剩余数量，remain_count > 0 才允许领取，防止超发
     */
    @Update("update t_coupon set remain_count = remain_count - 1 where id = #{couponId} and remain_count > 0")
    int decreaseRemainCount(@Param("couponId") Long couponId);
}
