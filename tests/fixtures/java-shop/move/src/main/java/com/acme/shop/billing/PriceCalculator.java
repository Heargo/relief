package com.acme.shop.billing;

import com.acme.shop.core.Item;
import com.acme.shop.core.money.Money;

import java.util.List;

public class PriceCalculator {
    public Money total(List<Item> items, String currency) {
        long sum = 0;
        for (Item item : items) {
            sum += item.cents();
        }
        return new Money(sum);
    }
}
