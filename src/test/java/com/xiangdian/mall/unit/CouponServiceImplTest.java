package com.xiangdian.mall.unit;

import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.entity.Coupon;
import com.xiangdian.mall.entity.UserCoupon;
import com.xiangdian.mall.mapper.CouponMapper;
import com.xiangdian.mall.mapper.UserCouponMapper;
import com.xiangdian.mall.service.impl.CouponServiceImpl;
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
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * 优惠券服务单元测试
 * 重点验证「每人限领一张」「原子扣减剩余数量」「不能领过期券」三条规则。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("CouponServiceImpl 单元测试：领券 / 我的优惠券")
class CouponServiceImplTest {

    @Mock
    private CouponMapper couponMapper;

    @Mock
    private UserCouponMapper userCouponMapper;

    private CouponServiceImpl couponService;

    @BeforeEach
    void setUp() {
        couponService = new CouponServiceImpl();
        ReflectionTestUtils.setField(couponService, "baseMapper", couponMapper);
        ReflectionTestUtils.setField(couponService, "userCouponMapper", userCouponMapper);
    }

    private Coupon coupon(Long id, Integer status, Integer remain, LocalDateTime start, LocalDateTime end) {
        Coupon c = new Coupon();
        c.setId(id);
        c.setCouponName("满 100 减 10");
        c.setCouponType(Coupon.TYPE_FULL_CUT);
        c.setThresholdAmount(new BigDecimal("100.00"));
        c.setDiscountAmount(new BigDecimal("10.00"));
        c.setStatus(status);
        c.setRemainCount(remain);
        c.setStartTime(start);
        c.setEndTime(end);
        return c;
    }

    private Coupon validCoupon() {
        return coupon(1L, Coupon.STATUS_ENABLE, 856,
                LocalDateTime.now().minusDays(10), LocalDateTime.now().plusDays(10));
    }

    @Test
    @DisplayName("领券成功：扣减剩余数量并生成未使用的用户券")
    void receive_success() {
        when(couponMapper.selectById(1L)).thenReturn(validCoupon());
        when(userCouponMapper.selectCount(any())).thenReturn(0L);
        when(couponMapper.decreaseRemainCount(1L)).thenReturn(1);
        when(userCouponMapper.insert(any(UserCoupon.class))).thenReturn(1);

        UserCoupon uc = couponService.receive(1L, 1L);

        assertEquals(1L, uc.getUserId());
        assertEquals(1L, uc.getCouponId());
        assertEquals(UserCoupon.STATUS_UNUSED, uc.getStatus());
        assertNotNull(uc.getReceiveTime());
        verify(couponMapper).decreaseRemainCount(1L);
    }

    @Test
    @DisplayName("领券失败：券不存在返回 1003")
    void receive_couponNotFound() {
        when(couponMapper.selectById(9L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 9L));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("不存在或已停用"));
    }

    @Test
    @DisplayName("领券失败：券已停用返回 1003")
    void receive_couponDisabled() {
        when(couponMapper.selectById(1L)).thenReturn(
                coupon(1L, Coupon.STATUS_DISABLE, 100, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1)));

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 1L));
        assertEquals(1003, e.getCode());
    }

    @Test
    @DisplayName("领券失败：券还没开始领取返回 1003")
    void receive_notStarted() {
        when(couponMapper.selectById(1L)).thenReturn(
                coupon(1L, Coupon.STATUS_ENABLE, 100, LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(5)));

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 1L));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("不在领取时间内"));
    }

    @Test
    @DisplayName("领券失败：券已过领取时间返回 1003")
    void receive_ended() {
        when(couponMapper.selectById(1L)).thenReturn(
                coupon(1L, Coupon.STATUS_ENABLE, 100, LocalDateTime.now().minusDays(5), LocalDateTime.now().minusDays(1)));

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 1L));
        assertEquals(1003, e.getCode());
    }

    @Test
    @DisplayName("领券失败：每人限领一张，重复领取返回 1003")
    void receive_alreadyReceived() {
        when(couponMapper.selectById(1L)).thenReturn(validCoupon());
        when(userCouponMapper.selectCount(any())).thenReturn(1L);

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 1L));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("每人限领一张"));
        verify(couponMapper, never()).decreaseRemainCount(any());
    }

    @Test
    @DisplayName("领券失败：剩余数量为 0（原子扣减返回 0 行）返回 1003")
    void receive_soldOut() {
        when(couponMapper.selectById(1L)).thenReturn(validCoupon());
        when(userCouponMapper.selectCount(any())).thenReturn(0L);
        when(couponMapper.decreaseRemainCount(1L)).thenReturn(0);

        BusinessException e = assertThrows(BusinessException.class, () -> couponService.receive(1L, 1L));
        assertEquals(1003, e.getCode());
        assertTrue(e.getMessage().contains("已领完"));
        verify(userCouponMapper, never()).insert(any(UserCoupon.class));
    }

    @Test
    @DisplayName("领券中心：只返回启用、有剩余、在有效期内的券")
    void listAvailable_delegate() {
        when(couponMapper.selectList(any())).thenReturn(Collections.singletonList(validCoupon()));

        List<Coupon> list = couponService.listAvailable();

        assertEquals(1, list.size());
        verify(couponMapper).selectList(any());
    }

    @Test
    @DisplayName("我的优惠券：没有记录时返回空列表而不是 null")
    void listByUser_empty() {
        when(userCouponMapper.selectList(any())).thenReturn(Collections.emptyList());

        assertNotNull(couponService.listByUser(1L));
        assertTrue(couponService.listByUser(1L).isEmpty());
    }

    @Test
    @DisplayName("我的优惠券：联表补齐券名、门槛与减免金额")
    void listByUser_fillCouponInfo() {
        UserCoupon uc = new UserCoupon();
        uc.setId(1L);
        uc.setUserId(1L);
        uc.setCouponId(1L);
        uc.setStatus(UserCoupon.STATUS_UNUSED);
        when(userCouponMapper.selectList(any())).thenReturn(Collections.singletonList(uc));
        when(couponMapper.selectBatchIds(any())).thenReturn(Collections.singletonList(validCoupon()));

        List<UserCoupon> list = couponService.listByUser(1L);

        assertEquals(1, list.size());
        assertEquals("满 100 减 10", list.get(0).getCouponName());
        assertEquals(new BigDecimal("100.00"), list.get(0).getThresholdAmount());
        assertEquals(new BigDecimal("10.00"), list.get(0).getDiscountAmount());
    }
}
