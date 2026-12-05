package com.acme.billing;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "orders", path = "/orders")
public interface OrdersClient {

    @GetMapping("/{id}")
    String get(@PathVariable("id") String id);
}
