package com.xiangdian.mall.unit;

import com.xiangdian.mall.common.BusinessException;
import com.xiangdian.mall.dto.LoginDTO;
import com.xiangdian.mall.dto.RegisterDTO;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.mapper.UserMapper;
import com.xiangdian.mall.service.impl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.util.DigestUtils;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.*;

/**
 * 用户服务单元测试（分层 + 单体架构，核心业务类）
 * 依赖全部用 Mock 替换，不启动 Spring 容器、不连数据库，只验证业务规则本身。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("UserServiceImpl 单元测试：注册 / 登录 / 账号状态")
class UserServiceImplTest {

    private static final String MD5_123456 = "e10adc3949ba59abbe56e057f20f883e";

    @Mock
    private UserMapper userMapper;

    private UserServiceImpl userService;

    @BeforeEach
    void setUp() {
        userService = new UserServiceImpl();
        // ServiceImpl 的 baseMapper 由 Spring 注入，单元测试中手工反射塞入 Mock
        ReflectionTestUtils.setField(userService, "baseMapper", userMapper);
    }

    private RegisterDTO registerDTO(String username, String password, String phone) {
        RegisterDTO dto = new RegisterDTO();
        dto.setUsername(username);
        dto.setPassword(password);
        dto.setNickname("刘博");
        dto.setPhone(phone);
        dto.setEmail("liubo@xd.com");
        return dto;
    }

    private User user(Long id, String username, String password, Integer status) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setPassword(password);
        u.setNickname("张伟");
        u.setPhone("13800138001");
        u.setStatus(status);
        return u;
    }

    @Test
    @DisplayName("注册成功：密码以 MD5 落库，响应中不返回密码")
    void register_success() {
        when(userMapper.selectCount(any())).thenReturn(0L);
        // register() 在 save 之后会把入参对象的密码置空，所以要在 insert 发生的瞬间抓取密码
        final String[] passwordAtInsert = new String[1];
        doAnswer(inv -> {
            passwordAtInsert[0] = ((User) inv.getArgument(0)).getPassword();
            return 1;
        }).when(userMapper).insert(any(User.class));

        User result = userService.register(registerDTO("liubo01", "123456", "13500135001"));

        assertNull(result.getPassword(), "响应中的密码必须被清空");
        assertEquals(User.STATUS_NORMAL, result.getStatus());
        assertEquals(MD5_123456, passwordAtInsert[0], "落库密码应为 123456 的 MD5");
        assertNotEquals("123456", passwordAtInsert[0], "数据库不能存明文密码");
    }

    @Test
    @DisplayName("注册失败：用户名已被占用，抛出 400 业务异常")
    void register_duplicateUsername() {
        when(userMapper.selectCount(any())).thenReturn(1L);

        BusinessException e = assertThrows(BusinessException.class,
                () -> userService.register(registerDTO("zhangwei", "123456", "13500135002")));

        assertEquals(400, e.getCode());
        assertTrue(e.getMessage().contains("用户名已被占用"));
        verify(userMapper, never()).insert(any(User.class));
    }

    @Test
    @DisplayName("登录成功：密码匹配，返回用户并清空密码")
    void login_success() {
        when(userMapper.selectOne(any(), anyBoolean())).thenReturn(
                user(1L, "zhangwei", MD5_123456, User.STATUS_NORMAL));

        LoginDTO dto = new LoginDTO();
        dto.setUsername("zhangwei");
        dto.setPassword("123456");

        User result = userService.login(dto);

        assertEquals(1L, result.getId());
        assertEquals("张伟", result.getNickname());
        assertNull(result.getPassword());
    }

    @Test
    @DisplayName("登录失败：密码错误返回 1004")
    void login_wrongPassword() {
        when(userMapper.selectOne(any(), anyBoolean())).thenReturn(
                user(1L, "zhangwei", MD5_123456, User.STATUS_NORMAL));

        LoginDTO dto = new LoginDTO();
        dto.setUsername("zhangwei");
        dto.setPassword("wrong-pwd");

        BusinessException e = assertThrows(BusinessException.class, () -> userService.login(dto));
        assertEquals(1004, e.getCode());
    }

    @Test
    @DisplayName("登录失败：用户不存在同样返回 1004，不泄漏账号是否存在")
    void login_userNotFound() {
        when(userMapper.selectOne(any(), anyBoolean())).thenReturn(null);

        LoginDTO dto = new LoginDTO();
        dto.setUsername("nobody");
        dto.setPassword("123456");

        BusinessException e = assertThrows(BusinessException.class, () -> userService.login(dto));
        assertEquals(1004, e.getCode());
    }

    @Test
    @DisplayName("登录失败：账号被禁用返回 1005")
    void login_disabled() {
        when(userMapper.selectOne(any(), anyBoolean())).thenReturn(
                user(3L, "wangfang", MD5_123456, User.STATUS_DISABLED));

        LoginDTO dto = new LoginDTO();
        dto.setUsername("wangfang");
        dto.setPassword("123456");

        BusinessException e = assertThrows(BusinessException.class, () -> userService.login(dto));
        assertEquals(1005, e.getCode());
    }

    @Test
    @DisplayName("启用 / 禁用账号成功")
    void changeStatus_success() {
        when(userMapper.selectById(1L)).thenReturn(user(1L, "zhangwei", MD5_123456, User.STATUS_NORMAL));
        when(userMapper.updateById(any(User.class))).thenReturn(1);

        assertTrue(userService.changeStatus(1L, User.STATUS_DISABLED));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userMapper).updateById(captor.capture());
        assertEquals(User.STATUS_DISABLED, captor.getValue().getStatus());
        assertNull(captor.getValue().getUsername(), "只更新状态，不应整行覆盖用户名");
    }

    @Test
    @DisplayName("禁用失败：用户不存在返回 404")
    void changeStatus_userNotFound() {
        when(userMapper.selectById(99L)).thenReturn(null);

        BusinessException e = assertThrows(BusinessException.class,
                () -> userService.changeStatus(99L, User.STATUS_DISABLED));
        assertEquals(404, e.getCode());
    }

    @Test
    @DisplayName("MD5 工具方法与数据库中的种子密码一致（防止改算法导致全部登录失败）")
    void md5_consistentWithSeedData() {
        String md5 = DigestUtils.md5DigestAsHex("123456".getBytes(StandardCharsets.UTF_8));
        assertEquals(MD5_123456, md5);
    }
}
