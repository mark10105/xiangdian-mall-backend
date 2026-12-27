package com.xiangdian.mall.common;

import lombok.Getter;

/**
 * 统一响应状态码
 */
@Getter
public enum ResultCode {

    SUCCESS(200, "操作成功"),
    PARAM_ERROR(400, "参数校验失败"),
    NOT_FOUND(404, "资源不存在"),
    BUSINESS_ERROR(500, "业务处理失败"),
    STOCK_NOT_ENOUGH(1001, "商品库存不足"),
    ORDER_STATUS_ERROR(1002, "订单状态不允许该操作"),
    COUPON_NOT_AVAILABLE(1003, "优惠券不可用"),
    LOGIN_FAILED(1004, "用户名或密码错误"),
    ACCOUNT_DISABLED(1005, "账号已被禁用");

    private final Integer code;
    private final String message;

    ResultCode(Integer code, String message) {
        this.code = code;
        this.message = message;
    }
}
