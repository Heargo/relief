package com.acme.shop.api;

import com.acme.shop.core.PriceCalculator;

public class OrderService {
    private final PriceCalculator calculator = new PriceCalculator();

    public long quote(long cents) {
        return calculator.total(cents);
    }
}
