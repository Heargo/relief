package com.acme.shop.core;

public class Item {
    private final String sku;
    private final long cents;

    public Item(String sku, long cents) {
        this.sku = sku;
        this.cents = cents;
    }

    public long cents() {
        return cents;
    }
}
