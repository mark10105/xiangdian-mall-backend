package com.xiangdian.mall.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 用户实体（t_user）
 * 生命周期：注册 → 正常使用 → 禁用/注销；状态字段 status 随业务操作变化
 */
@Data
@TableName("t_user")
public class User {

    /** 用户状态：正常 */
    public static final Integer STATUS_NORMAL = 1;
    /** 用户状态：禁用 */
    public static final Integer STATUS_DISABLED = 0;

    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    private String username;

    private String password;

    private String nickname;

    private String phone;

    private String email;

    private String avatar;

    /** 1-正常 0-禁用 */
    private Integer status;

    private LocalDateTime createTime;

    private LocalDateTime updateTime;
}
