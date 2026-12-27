package com.xiangdian.mall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.xiangdian.mall.entity.Order;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;
import java.util.Map;

/**
 * 订单 Mapper：分页、按状态查询可直接用 LambdaQueryWrapper，
 * 状态统计需要 GROUP BY，写在 OrderMapper.xml 中
 */
@Mapper
public interface OrderMapper extends BaseMapper<Order> {

    /**
     * 按订单状态统计笔数与金额（用于商家看板）
     */
    List<Map<String, Object>> statAmountByStatus();
}
