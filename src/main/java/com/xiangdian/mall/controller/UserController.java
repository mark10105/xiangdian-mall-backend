package com.xiangdian.mall.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.xiangdian.mall.common.Result;
import com.xiangdian.mall.dto.LoginDTO;
import com.xiangdian.mall.dto.RegisterDTO;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.service.UserService;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;
import javax.validation.Valid;

@RestController
@RequestMapping("/api/users")
public class UserController {

    @Resource
    private UserService userService;

    /** 注册 */
    @PostMapping("/register")
    public Result<User> register(@Valid @RequestBody RegisterDTO dto) {
        return Result.success("注册成功", userService.register(dto));
    }

    /** 登录 */
    @PostMapping("/login")
    public Result<User> login(@Valid @RequestBody LoginDTO dto) {
        return Result.success("登录成功", userService.login(dto));
    }

    /** 查询用户详情 */
    @GetMapping("/{id}")
    public Result<User> detail(@PathVariable Long id) {
        return Result.success(userService.getById(id));
    }

    /** 用户列表（分页） */
    @GetMapping
    public Result<IPage<User>> page(@RequestParam(defaultValue = "1") long pageNum,
                                    @RequestParam(defaultValue = "10") long pageSize,
                                    @RequestParam(required = false) String keyword) {
        IPage<User> page = userService.page(new Page<>(pageNum, pageSize),
                Wrappers.<User>lambdaQuery()
                        .like(keyword != null && !keyword.isEmpty(), User::getUsername, keyword)
                        .orderByDesc(User::getId));
        page.getRecords().forEach(u -> u.setPassword(null));
        return Result.success(page);
    }

    /** 启用 / 禁用账号 */
    @PutMapping("/{id}/status")
    public Result<Boolean> changeStatus(@PathVariable Long id, @RequestParam Integer status) {
        return Result.success(userService.changeStatus(id, status));
    }
}
