package com.acme.shop.web;

import com.acme.shop.billing.PriceCalculator;
import com.acme.shop.core.Item;
import com.acme.shop.core.money.Money;

import java.util.List;

public class Checkout {
    private final PriceCalculator calculator = new PriceCalculator();

    public Money quote(List<Item> items) {
        return calculator.total(items, "EUR");
    }
}
