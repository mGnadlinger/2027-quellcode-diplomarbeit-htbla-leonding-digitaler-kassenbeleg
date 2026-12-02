package at.bmd.support;

import com.sun.net.httpserver.HttpServer;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

// Fakes the real backend so InvoiceResource's success path can be tested without the real backend running.
public class FakeBackendHappyPathResource implements QuarkusTestResourceLifecycleManager {

    private HttpServer server;

    @Override
    public Map<String, String> start() {
        try {
            server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new RuntimeException(e);
        }

        UUID publicId = UUID.randomUUID();

        server.createContext("/saveInvoiceAndCreateQRCode/invoice", exchange -> {
            String body = "{\"publicId\":\"" + publicId + "\",\"receiptNumber\":1058}";
            respond(exchange, 200, "application/json", body);
        });
        server.createContext("/saveInvoiceAndCreateQRCode/qr", exchange ->
                respond(exchange, 200, "text/plain", "<svg>fake-qr</svg>"));
        server.createContext("/saveInvoiceAndCreateQRCode/url/", exchange ->
                respond(exchange, 200, "text/plain", "http://localhost:4200/invoice/" + publicId));

        server.setExecutor(null);
        server.start();

        return Map.of("quarkus.rest-client.backend-api.url", "http://localhost:" + server.getAddress().getPort());
    }

    @Override
    public void stop() {
        if (server != null) {
            server.stop(0);
        }
    }

    private static void respond(com.sun.net.httpserver.HttpExchange exchange, int status, String contentType, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", contentType);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
