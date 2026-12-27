package com.xiangdian.mall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.xiangdian.mall.entity.Product;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 商品 Mapper
 * 除 BaseMapper 通用 CRUD 外，自定义两条 SQL（见 resources/mapper/ProductMapper.xml）：
 * 1) decreaseStock：带库存判断的原子扣减，防止超卖
 * 2) selectHotProducts：按销量倒序的热销榜
 */
@Mapper
public interface ProductMapper extends BaseMapper<Product> {

    /**
     * 原子扣减库存：只有 stock >= quantity 时才会更新成功，返回影响行数
     */
    int decreaseStock(@Param("id") Long id, @Param("quantity") Integer quantity);

    /**
     * 归还库存（取消订单 / 退款时调用）
     */
    int increaseStock(@Param("id") Long id, @Param("quantity") Integer quantity);

    /**
     * 热销商品榜
     */
    List<Product> selectHotProducts(@Param("limit") Integer limit);
}
