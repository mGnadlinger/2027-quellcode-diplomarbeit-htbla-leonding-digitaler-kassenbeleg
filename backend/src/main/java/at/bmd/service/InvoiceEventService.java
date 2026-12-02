package at.bmd.service;

import io.smallrye.mutiny.Multi;
import io.smallrye.mutiny.operators.multi.processors.BroadcastProcessor;
import jakarta.enterprise.context.ApplicationScoped;

// broadcasts a ping whenever an invoice is created or its view count changes, so connected clients
// (invoice overview page) can refetch their list instead of polling for changes
@ApplicationScoped
public class InvoiceEventService {

    private final BroadcastProcessor<String> processor = BroadcastProcessor.create();

    public void notifyInvoiceCreated() {
        processor.onNext("invoice-created");
    }

    public void notifyInvoiceViewed() {
        processor.onNext("invoice-viewed");
    }

    public Multi<String> stream() {
        return processor;
    }
}
