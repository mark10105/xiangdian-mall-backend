package com.xiangdian.mall;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 饷店电商系统后端启动类
 * 实验八：数据库与后端代码搭建
 */
@SpringBootApplication
@MapperScan("com.xiangdian.mall.mapper")
public class MallApplication {

    public static void main(String[] args) {
        SpringApplication.run(MallApplication.class, args);
        System.out.println("饷店电商系统后端启动成功：http://127.0.0.1:8080");
    }
}
