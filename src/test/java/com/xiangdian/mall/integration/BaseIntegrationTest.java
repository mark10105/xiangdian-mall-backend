package com.xiangdian.mall.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.context.jdbc.SqlConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * 集成测试基类：启动完整 Spring 容器（Controller → Service → Mapper → MySQL）。
 * <p>
 * 与单元测试的区别：这里不打桩，请求从 MockMvc 进入、经 DispatcherServlet 分发到 Controller，
 * 再调用真实 Service、真实 MyBatis Mapper、真实 MySQL 事务，最后断言 HTTP 响应与库内数据。
 * <p>
 * 每个测试方法执行前用 @Sql 重建 11 张表与种子数据（schema-test.sql），保证用例之间互不影响。
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql(scripts = "classpath:sql/schema-test.sql",
        executionPhase = Sql.ExecutionPhase.BEFORE_TEST_METHOD,
        config = @SqlConfig(encoding = "UTF-8", separator = ";"))
public abstract class BaseIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    /* ---------------- 请求封装：统一断言 HTTP 200，业务结果看 code ---------------- */

    protected JsonNode getJson(String url) throws Exception {
        return execute(get(url));
    }

    protected JsonNode postJson(String url, Object body) throws Exception {
        return execute(post(url)
                .contentType(MediaType.APPLICATION_JSON)
                .characterEncoding("UTF-8")
                .content(objectMapper.writeValueAsBytes(body)));
    }

    protected JsonNode putParams(String url, String... params) throws Exception {
        MockHttpServletRequestBuilder builder =
                org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(url);
        for (int i = 0; i < params.length; i += 2) {
            builder = builder.param(params[i], params[i + 1]);
        }
        return execute(builder);
    }

    private JsonNode execute(MockHttpServletRequestBuilder builder) throws Exception {
        MvcResult result = mockMvc.perform(builder).andReturn();
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertEquals(200, result.getResponse().getStatus(),
                "本工程约定 HTTP 状态码恒为 200，业务成败由 code 表达，实际响应：" + body);
        return objectMapper.readTree(body);
    }

    /* ---------------- 断言工具 ---------------- */

    protected void assertSuccess(JsonNode response) {
        assertEquals(200, response.get("code").asInt(), "接口应返回成功，实际：" + response);
    }

    protected void assertCode(JsonNode response, int expectedCode) {
        assertEquals(expectedCode, response.get("code").asInt(), "业务码不符，实际响应：" + response);
    }

    protected void assertMessageContains(JsonNode response, String keyword) {
        String message = response.get("message").asText();
        assertTrue(message.contains(keyword), "响应消息应包含【" + keyword + "】，实际：" + message);
    }
}
