package at.bmd.service;

import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class QRCodeServiceTest {

    @Inject
    InvoiceQRCodeService qrCodeService;

    @Test
    void createQRCode_returnsWellFormedSvg() {
        String svg = qrCodeService.createQRCode("http://localhost:4200/invoice/some-public-id");

        assertTrue(svg.startsWith("<svg"));
        assertTrue(svg.trim().endsWith("</svg>"));
        assertTrue(svg.contains("<path"));
    }

    @Test
    void createQRCode_forDifferentInput_producesDifferentSvg() {
        String firstSvg = qrCodeService.createQRCode("http://localhost:4200/invoice/first");
        String secondSvg = qrCodeService.createQRCode("http://localhost:4200/invoice/second");

        assertNotEquals(firstSvg, secondSvg);
    }

    @Test
    void createQRCode_withDataTooLongToEncode_throwsBadRequest() {
        String tooLong = "a".repeat(5000);

        WebApplicationException exception = assertThrows(WebApplicationException.class,
                () -> qrCodeService.createQRCode(tooLong));
        assertEquals(Response.Status.BAD_REQUEST.getStatusCode(), exception.getResponse().getStatus());
    }

    @Test
    void createQRCodeBase64_returnsDecodablePngImage() {
        String base64 = qrCodeService.createQRCodeBase64("http://localhost:4200/invoice/some-public-id");

        byte[] png = Base64.getDecoder().decode(base64);
        // PNG file signature: 0x89 'P' 'N' 'G' '\r' '\n' 0x1A '\n'
        assertEquals((byte) 0x89, png[0]);
        assertEquals('P', png[1]);
        assertEquals('N', png[2]);
        assertEquals('G', png[3]);
    }

    @Test
    void createQRCodeBase64_forDifferentInput_producesDifferentImage() {
        String first = qrCodeService.createQRCodeBase64("http://localhost:4200/invoice/first");
        String second = qrCodeService.createQRCodeBase64("http://localhost:4200/invoice/second");

        assertNotEquals(first, second);
    }

    @Test
    void createQRCodeBase64_withDataTooLongToEncode_throwsBadRequest() {
        String tooLong = "a".repeat(5000);

        WebApplicationException exception = assertThrows(WebApplicationException.class,
                () -> qrCodeService.createQRCodeBase64(tooLong));
        assertEquals(Response.Status.BAD_REQUEST.getStatusCode(), exception.getResponse().getStatus());
    }
}
