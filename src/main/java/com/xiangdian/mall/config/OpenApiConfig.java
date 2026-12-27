package com.xiangdian.mall.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 接口文档配置（实验十新增）。
 * <p>
 * 实验八、实验九的前端文档页是手写的 {@code #/api-docs}，只能说明"有哪些接口"，
 * 不能在线调试。本实验引入 Knife4j（对 springdoc-openapi 的增强 UI），
 * 由它扫描 6 个 Controller 上的 Swagger 注解自动生成文档，
 * 启动后访问 http://localhost:8080/doc.html 即可查看并直接发起请求。
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI mallOpenAPI() {
        return new OpenAPI().info(new Info()
                .title("饷店商城 后端接口文档")
                .version("1.0.0")
                .description("软件体系结构 实验十 —— 分层 + 单体架构，6 个 Controller / 31 个 REST 接口")
                .contact(new Contact().name("刘博").email("2498010344@example.com")));
    }
}
