package com.xiangdian.mall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.xiangdian.mall.entity.CartItem;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 购物车 Mapper：自定义联表查询，一次取出购物车项 + 商品最新价格与库存
 */
@Mapper
public interface CartItemMapper extends BaseMapper<CartItem> {

    List<CartItem> selectDetailByUserId(@Param("userId") Long userId);
}
