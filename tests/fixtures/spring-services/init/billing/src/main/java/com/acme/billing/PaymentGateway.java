package com.acme.billing;

import org.springframework.web.client.RestClient;

public class PaymentGateway {

    private final RestClient restClient;

    public PaymentGateway(RestClient restClient) {
        this.restClient = restClient;
    }

    public void charge(String id) {
        restClient.post().uri("/orders/{id}/pay", id).retrieve().toBodilessEntity();
    }
}
