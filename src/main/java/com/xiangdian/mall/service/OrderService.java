package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.dto.CreateOrderDTO;
import com.xiangdian.mall.dto.OrderDetailVO;
import com.xiangdian.mall.entity.Order;

import java.util.List;
import java.util.Map;

public interface OrderService extends IService<Order> {

    /** 下单：校验库存 → 扣库存 → 算优惠 → 写订单/明细/支付单 → 清购物车（同一事务） */
    OrderDetailVO createOrder(CreateOrderDTO dto);

    /** 按订单号查询聚合详情 */
    OrderDetailVO detailByOrderNo(String orderNo);

    /** 我的订单：按用户 + 状态分页 */
    IPage<Order> pageByUser(Long userId, Integer status, long pageNum, long pageSize);

    /** 支付：待支付 → 已支付 */
    boolean pay(Long orderId, Integer payType);

    /** 发货：已支付 → 已发货，并生成物流单 */
    boolean ship(Long orderId, String company, String trackingNo);

    /** 确认收货：已发货 → 已完成 */
    boolean confirm(Long orderId);

    /** 取消订单：仅待支付可取消，回滚库存与优惠券 */
    boolean cancel(Long orderId);

    /** 订单状态统计 */
    List<Map<String, Object>> statByStatus();
}
