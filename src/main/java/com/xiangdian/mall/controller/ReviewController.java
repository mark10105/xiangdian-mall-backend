package com.xiangdian.mall.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.entity.Review;
import com.xiangdian.mall.service.ReviewService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    @Resource
    private ReviewService reviewService;

    /** 发表评价（订单完成后，一条明细一次） */
    @PostMapping
    public Result<Review> add(@RequestBody Review review) {
        return Result.success("评价成功", reviewService.addReview(review));
    }

    /** 商品评价列表 */
    @GetMapping("/product/{productId}")
    public Result<IPage<Review>> pageByProduct(@PathVariable Long productId,
                                               @RequestParam(defaultValue = "1") long pageNum,
                                               @RequestParam(defaultValue = "10") long pageSize) {
        return Result.success(reviewService.pageByProduct(productId, pageNum, pageSize));
    }

    /** 审核评价：0-待审核 1-发布 2-隐藏 */
    @PutMapping("/{id}/audit")
    public Result<Boolean> audit(@PathVariable Long id, @RequestParam Integer status) {
        return Result.success(reviewService.audit(id, status));
    }
}
