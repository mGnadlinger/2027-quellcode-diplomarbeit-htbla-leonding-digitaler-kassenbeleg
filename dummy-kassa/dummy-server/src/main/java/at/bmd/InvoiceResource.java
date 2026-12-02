package at.bmd;

import at.bmd.models.Invoice;
import at.bmd.models.TriggerResponse;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;

import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.rest.client.inject.RestClient;

import java.io.IOException;

@Path("/trigger")
public class InvoiceResource {

    @Inject
    @RestClient
    BackendClient backendClient;

    InvoiceXmlLoader invoiceXmlLoader = new InvoiceXmlLoader();

    @POST
    @Path("/{index}")
    public Response trigger(@PathParam("index") int index, @QueryParam("personalizationCode") String personalizationCode) {

        Invoice invoice;
        try {
            invoice = invoiceXmlLoader.loadInvoice(index-1);
        } catch (IOException | IllegalStateException e) {
            throw new WebApplicationException("Failed to load invoice XML: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        invoice.setPersonalizationCashRegisterId(personalizationCode);

        System.out.println("Sending invoice: " + invoice.getReceiptNumber());

        Invoice response;
        try {
            response = backendClient.sendInvoice(invoice);
        } catch (WebApplicationException e) {
            throw new WebApplicationException("Backend rejected invoice: " + e.getMessage(), e, e.getResponse().getStatus());
        } catch (ProcessingException e) {
            throw new WebApplicationException("Backend not reachable: " + e.getMessage(), e, Response.Status.BAD_GATEWAY);
        }

        if (response == null || response.getPublicId() == null) {
            throw new WebApplicationException("Backend returned no invoice data", Response.Status.BAD_GATEWAY);
        }

        System.out.println("Created invoice ID: " + response.getPublicId());

        String qrCode;
        try {
            qrCode = backendClient.createQRCode(response.getPublicId());
        } catch (WebApplicationException e) {
            throw new WebApplicationException("Backend rejected QR code request: " + e.getMessage(), e, e.getResponse().getStatus());
        } catch (ProcessingException e) {
            throw new WebApplicationException("Backend not reachable: " + e.getMessage(), e, Response.Status.BAD_GATEWAY);
        }

        System.out.println("Created QR code: " + qrCode);


        String invoiceURL;
        try {
            invoiceURL = backendClient.getInvoiceURl(response.getPublicId());
        } catch (WebApplicationException e) {
            throw new WebApplicationException("Backend rejected URL request: " + e.getMessage(), e, e.getResponse().getStatus());
        } catch (ProcessingException e) {
            throw new WebApplicationException("Backend not reachable: " + e.getMessage(), e, Response.Status.BAD_GATEWAY);
        }

        System.out.println("Created invoice URL: " + invoiceURL);


        return Response.ok().entity(new TriggerResponse(qrCode, invoiceURL)).build();
    }
}