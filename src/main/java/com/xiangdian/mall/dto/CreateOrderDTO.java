package com.xiangdian.mall.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotEmpty;
import javax.validation.constraints.NotNull;
import java.util.List;

/**
 * 下单参数：勾选的购物车项 + 收货信息 + 可选优惠券
 */
@Data
public class CreateOrderDTO {

    @NotNull(message = "用户 id 不能为空")
    private Long userId;

    /** 参与结算的购物车项 id 集合 */
    @NotEmpty(message = "请至少选择一件商品")
    private List<Long> cartItemIds;

    @NotBlank(message = "收货人不能为空")
    private String receiverName;

    @NotBlank(message = "收货手机号不能为空")
    private String receiverPhone;

    @NotBlank(message = "收货地址不能为空")
    private String receiverAddress;

    /** 使用的用户优惠券 id，可为空 */
    private Long userCouponId;

    private String remark;
}
