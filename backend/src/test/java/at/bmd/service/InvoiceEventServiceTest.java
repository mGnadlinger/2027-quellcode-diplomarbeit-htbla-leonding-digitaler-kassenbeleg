package at.bmd.service;

import io.smallrye.mutiny.helpers.test.AssertSubscriber;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

class InvoiceEventServiceTest {

    @Test
    void notifyInvoiceCreated_deliversPingToActiveSubscriber() {
        InvoiceEventService service = new InvoiceEventService();
        AssertSubscriber<String> subscriber = service.stream()
                .subscribe().withSubscriber(AssertSubscriber.create(Long.MAX_VALUE));

        service.notifyInvoiceCreated();

        subscriber.assertItems("invoice-created");
    }

    @Test
    void notifyInvoiceCreated_calledTwice_deliversTwoPings() {
        InvoiceEventService service = new InvoiceEventService();
        AssertSubscriber<String> subscriber = service.stream()
                .subscribe().withSubscriber(AssertSubscriber.create(Long.MAX_VALUE));

        service.notifyInvoiceCreated();
        service.notifyInvoiceCreated();

        subscriber.assertItems("invoice-created", "invoice-created");
    }

    @Test
    void notifyInvoiceCreated_broadcastsToEveryActiveSubscriber() {
        InvoiceEventService service = new InvoiceEventService();
        AssertSubscriber<String> subscriberA = service.stream()
                .subscribe().withSubscriber(AssertSubscriber.create(Long.MAX_VALUE));
        AssertSubscriber<String> subscriberB = service.stream()
                .subscribe().withSubscriber(AssertSubscriber.create(Long.MAX_VALUE));

        service.notifyInvoiceCreated();

        subscriberA.assertItems("invoice-created");
        subscriberB.assertItems("invoice-created");
    }

    @Test
    void notifyInvoiceCreated_withNoSubscribers_doesNotThrow() {
        InvoiceEventService service = new InvoiceEventService();

        assertDoesNotThrow(service::notifyInvoiceCreated);
    }
}
