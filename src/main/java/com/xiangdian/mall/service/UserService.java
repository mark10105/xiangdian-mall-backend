package com.xiangdian.mall.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.xiangdian.mall.dto.LoginDTO;
import com.xiangdian.mall.dto.RegisterDTO;
import com.xiangdian.mall.entity.User;

public interface UserService extends IService<User> {

    /** 注册：用户名唯一校验 + 密码加密存储 */
    User register(RegisterDTO dto);

    /** 登录：校验密码与账号状态 */
    User login(LoginDTO dto);

    /** 修改账号状态：正常 / 禁用 */
    boolean changeStatus(Long userId, Integer status);
}
