package com.xiangdian.mall.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.dto.CreateOrderDTO;
import com.xiangdian.mall.dto.OrderDetailVO;
import com.xiangdian.mall.entity.Order;
import com.xiangdian.mall.service.OrderService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;
import javax.validation.Valid;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    @Resource
    private OrderService orderService;

    /** 提交订单（事务：扣库存 + 写订单 + 写明细 + 写支付单 + 清购物车） */
    @PostMapping
    public Result<OrderDetailVO> create(@Valid @RequestBody CreateOrderDTO dto) {
        return Result.success("下单成功", orderService.createOrder(dto));
    }

    /** 订单详情（订单 + 明细 + 支付 + 物流） */
    @GetMapping("/{orderNo}")
    public Result<OrderDetailVO> detail(@PathVariable String orderNo) {
        return Result.success(orderService.detailByOrderNo(orderNo));
    }

    /** 我的订单分页 */
    @GetMapping
    public Result<IPage<Order>> page(@RequestParam Long userId,
                                     @RequestParam(required = false) Integer status,
                                     @RequestParam(defaultValue = "1") long pageNum,
                                     @RequestParam(defaultValue = "10") long pageSize) {
        return Result.success(orderService.pageByUser(userId, status, pageNum, pageSize));
    }

    /** 支付 */
    @PutMapping("/{id}/pay")
    public Result<Boolean> pay(@PathVariable Long id, @RequestParam(defaultValue = "1") Integer payType) {
        return Result.success("支付成功", orderService.pay(id, payType));
    }

    /** 发货 */
    @PutMapping("/{id}/ship")
    public Result<Boolean> ship(@PathVariable Long id,
                                @RequestParam String company,
                                @RequestParam String trackingNo) {
        return Result.success("发货成功", orderService.ship(id, company, trackingNo));
    }

    /** 确认收货 */
    @PutMapping("/{id}/confirm")
    public Result<Boolean> confirm(@PathVariable Long id) {
        return Result.success("确认收货成功", orderService.confirm(id));
    }

    /** 取消订单（回滚库存与优惠券） */
    @PutMapping("/{id}/cancel")
    public Result<Boolean> cancel(@PathVariable Long id) {
        return Result.success("订单已取消", orderService.cancel(id));
    }

    /** 订单状态统计看板 */
    @GetMapping("/stat/summary")
    public Result<List<Map<String, Object>>> stat() {
        return Result.success(orderService.statByStatus());
    }
}
