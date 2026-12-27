package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.entity.Product;

import java.util.List;

public interface ProductService extends IService<Product> {

    /** 分页 + 关键字 + 店铺 + 状态 组合查询 */
    IPage<Product> pageQuery(long pageNum, long pageSize, String keyword, Long shopId, Integer status);

    /** 上架 / 下架 */
    boolean changeStatus(Long productId, Integer status);

    /** 热销榜 */
    List<Product> hotList(int limit);

    /** 扣减库存（下单时调用），库存不足抛业务异常 */
    void deductStock(Long productId, Integer quantity);
}
