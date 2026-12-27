package com.xiangdian.mall.integration;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.xiangdian.mall.entity.User;
import com.xiangdian.mall.mapper.UserMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.util.DigestUtils;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 用户服务集成测试：注册 → 登录 → 账号状态 → 列表。
 * <p>
 * 覆盖从 HTTP 接口到 MySQL 的完整链路，重点验证：
 * ① MD5 密码只在存入时出现，接口响应不泄漏；
 * ② 参数校验在 Controller 层由 @Valid 拦截；
 * ③ 禁用账号无法登录（1005）。
 */
@DisplayName("集成测试：用户注册与登录链路")
class UserIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private UserMapper userMapper;

    private Map<String, Object> registerBody(String username, String password, String phone) {
        Map<String, Object> body = new HashMap<>();
        body.put("username", username);
        body.put("password", password);
        body.put("nickname", "刘博");
        body.put("phone", phone);
        body.put("email", "liubo@xd.com");
        return body;
    }

    @Test
    @DisplayName("注册成功：密码 MD5 落库、响应不带密码，且能立即登录")
    void registerThenLogin() throws Exception {
        JsonNode registered = postJson("/api/users/register", registerBody("liubo01", "123456", "13500135001"));
        assertSuccess(registered);
        assertTrue(registered.get("data").get("password").isNull(), "响应中的密码必须为 null");

        Long newId = registered.get("data").get("id").asLong();
        User saved = userMapper.selectById(newId);
        assertNotNull(saved);
        assertEquals(DigestUtils.md5DigestAsHex("123456".getBytes(StandardCharsets.UTF_8)), saved.getPassword(),
                "数据库应存 MD5 而不是明文");
        assertEquals(User.STATUS_NORMAL, saved.getStatus());

        Map<String, Object> loginBody = new HashMap<>();
        loginBody.put("username", "liubo01");
        loginBody.put("password", "123456");
        JsonNode login = postJson("/api/users/login", loginBody);
        assertSuccess(login);
        assertEquals(newId.longValue(), login.get("data").get("id").asLong());
        assertTrue(login.get("data").get("password").isNull());
    }

    @Test
    @DisplayName("注册失败：用户名重复（唯一索引 + Service 前置校验双保险）")
    void registerDuplicate() throws Exception {
        JsonNode response = postJson("/api/users/register", registerBody("zhangwei", "123456", "13500135009"));
        assertCode(response, 400);
        assertMessageContains(response, "用户名已被占用");
        assertEquals(0, userMapper.selectCount(
                Wrappers.<User>lambdaQuery().eq(User::getPhone, "13500135009")).intValue(),
                "校验失败不应写库");
    }

    @Test
    @DisplayName("注册失败：用户名过短与手机号格式错误都被 @Valid 拦截")
    void registerValidation() throws Exception {
        Map<String, Object> shortName = registerBody("abc", "123456", "13500135002");
        JsonNode r1 = postJson("/api/users/register", shortName);
        assertCode(r1, 400);
        assertMessageContains(r1, "username");

        Map<String, Object> badPhone = registerBody("liubo02", "123456", "12345");
        JsonNode r2 = postJson("/api/users/register", badPhone);
        assertCode(r2, 400);
        assertMessageContains(r2, "phone");
    }

    @Test
    @DisplayName("登录失败：密码错误 1004、账号禁用 1005 分别对应不同业务码")
    void loginFailureCases() throws Exception {
        Map<String, Object> wrongPwd = new HashMap<>();
        wrongPwd.put("username", "zhangwei");
        wrongPwd.put("password", "wrong-pwd");
        JsonNode r1 = postJson("/api/users/login", wrongPwd);
        assertCode(r1, 1004);

        Map<String, Object> disabled = new HashMap<>();
        disabled.put("username", "wangfang");
        disabled.put("password", "123456");
        JsonNode r2 = postJson("/api/users/login", disabled);
        assertCode(r2, 1005);
        assertMessageContains(r2, "禁用");
    }

    @Test
    @DisplayName("禁用账号后无法再次登录，启用后恢复（状态字段驱动整条链路）")
    void changeStatusAffectsLogin() throws Exception {
        JsonNode disabled = putParams("/api/users/1/status", "status", "0");
        assertSuccess(disabled);
        assertEquals(User.STATUS_DISABLED, userMapper.selectById(1L).getStatus());

        Map<String, Object> loginBody = new HashMap<>();
        loginBody.put("username", "zhangwei");
        loginBody.put("password", "123456");
        assertCode(postJson("/api/users/login", loginBody), 1005);

        assertSuccess(putParams("/api/users/1/status", "status", "1"));
        assertSuccess(postJson("/api/users/login", loginBody));
    }

    @Test
    @DisplayName("用户列表分页：password 字段被统一清空后才返回")
    void pageUsers() throws Exception {
        JsonNode page = getJson("/api/users?pageNum=1&pageSize=10");
        assertSuccess(page);
        assertEquals(4, page.get("data").get("total").asInt());
        for (JsonNode record : page.get("data").get("records")) {
            assertTrue(record.get("password").isNull(), "列表接口不能返回密码");
        }
    }

    @Test
    @DisplayName("禁用不存在的用户返回 404")
    void changeStatusNotFound() throws Exception {
        JsonNode response = putParams("/api/users/999/status", "status", "0");
        assertCode(response, 404);
    }
}
