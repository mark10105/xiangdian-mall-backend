package com.xiangdian.mall.service.impl;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.common.ResultCode;
import com.xiangdian.mall.dto.LoginDTO;
import com.xiangdian.mall.dto.RegisterDTO;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.mapper.UserMapper;
import com.xiangdian.mall.service.UserService;
import org.springframework.stereotype.Service;
import org.springframework.util.DigestUtils;

import java.nio.charset.StandardCharsets;

@Service
public class UserServiceImpl extends ServiceImpl<UserMapper, User> implements UserService {

    @Override
    public User register(RegisterDTO dto) {
        long count = count(Wrappers.<User>lambdaQuery().eq(User::getUsername, dto.getUsername()));
        if (count > 0) {
            throw new BusinessException(ResultCode.PARAM_ERROR.getCode(), "用户名已被占用");
        }
        User user = new User();
        user.setUsername(dto.getUsername());
        // 数据库不存明文密码，统一 MD5 存储（实验用，生产应使用 BCrypt）
        user.setPassword(DigestUtils.md5DigestAsHex(dto.getPassword().getBytes(StandardCharsets.UTF_8)));
        user.setNickname(dto.getNickname());
        user.setPhone(dto.getPhone());
        user.setEmail(dto.getEmail());
        user.setStatus(User.STATUS_NORMAL);
        save(user);
        user.setPassword(null); // 注册成功的响应同样不回传密码
        return user;
    }

    @Override
    public User login(LoginDTO dto) {
        User user = getOne(Wrappers.<User>lambdaQuery().eq(User::getUsername, dto.getUsername()), false);
        String md5 = DigestUtils.md5DigestAsHex(dto.getPassword().getBytes(StandardCharsets.UTF_8));
        if (user == null || !md5.equals(user.getPassword())) {
            throw new BusinessException(ResultCode.LOGIN_FAILED);
        }
        if (User.STATUS_DISABLED.equals(user.getStatus())) {
            throw new BusinessException(ResultCode.ACCOUNT_DISABLED);
        }
        user.setPassword(null); // 响应中不返回密码
        return user;
    }

    @Override
    public boolean changeStatus(Long userId, Integer status) {
        User user = getById(userId);
        if (user == null) {
            throw new BusinessException(ResultCode.NOT_FOUND.getCode(), "用户不存在");
        }
        User update = new User();
        update.setId(userId);
        update.setStatus(status);
        return updateById(update);
    }
}
