package com.xiangdian.mall.dto;

import com.xiangdian.mall.entity.Logistics;
import com.xiangdian.mall.entity.Order;
import com.xiangdian.mall.entity.OrderItem;
import com.xiangdian.mall.entity.Payment;
import lombok.Data;

import java.util.List;

/**
 * 订单详情聚合对象：订单主表 + 明细 + 支付 + 物流
 */
@Data
public class OrderDetailVO {

    private Order order;

    private List<OrderItem> items;

    private Payment payment;

    private Logistics logistics;
}
