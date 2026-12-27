package com.xiangdian.mall.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.entity.Product;
import com.xiangdian.mall.service.ProductService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;
import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    @Resource
    private ProductService productService;

    /** 商品列表：关键字 + 店铺 + 状态 + 分页 */
    @GetMapping
    public Result<IPage<Product>> page(@RequestParam(defaultValue = "1") long pageNum,
                                       @RequestParam(defaultValue = "10") long pageSize,
                                       @RequestParam(required = false) String keyword,
                                       @RequestParam(required = false) Long shopId,
                                       @RequestParam(required = false) Integer status) {
        return Result.success(productService.pageQuery(pageNum, pageSize, keyword, shopId, status));
    }

    /** 热销榜 */
    @GetMapping("/hot")
    public Result<List<Product>> hot(@RequestParam(defaultValue = "5") int limit) {
        return Result.success(productService.hotList(limit));
    }

    @GetMapping("/{id}")
    public Result<Product> detail(@PathVariable Long id) {
        return Result.success(productService.getById(id));
    }

    /** 新增商品 */
    @PostMapping
    public Result<Product> save(@RequestBody Product product) {
        productService.save(product);
        // 重新查询以返回数据库生成的创建时间
        return Result.success("新增成功", productService.getById(product.getId()));
    }

    /** 修改商品 */
    @PutMapping("/{id}")
    public Result<Boolean> update(@PathVariable Long id, @RequestBody Product product) {
        product.setId(id);
        return Result.success(productService.updateById(product));
    }

    /** 上架 / 下架 */
    @PutMapping("/{id}/status")
    public Result<Boolean> changeStatus(@PathVariable Long id, @RequestParam Integer status) {
        return Result.success(productService.changeStatus(id, status));
    }

    /** 删除商品（逻辑上应先下架） */
    @DeleteMapping("/{id}")
    public Result<Boolean> remove(@PathVariable Long id) {
        return Result.success(productService.removeById(id));
    }
}
