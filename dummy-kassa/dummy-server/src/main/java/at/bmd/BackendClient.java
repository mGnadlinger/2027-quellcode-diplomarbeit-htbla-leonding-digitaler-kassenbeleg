package at.bmd;

import at.bmd.models.Invoice;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

import java.util.UUID;

@RegisterRestClient(configKey = "backend-api")
@Path("/saveInvoiceAndCreateQRCode")
public interface BackendClient {

    @POST
    @Path("/invoice")
    @Consumes(MediaType.APPLICATION_JSON)
    @Produces(MediaType.APPLICATION_JSON)
    Invoice sendInvoice(Invoice invoice);

    @POST
    @Path("/qr")
    @Consumes(MediaType.APPLICATION_JSON)
    @Produces(MediaType.TEXT_PLAIN)
    String createQRCode(UUID publicId);

    @GET
    @Path("/url/{publicId}")
    @Produces(MediaType.TEXT_PLAIN)
    String getInvoiceURl(@PathParam("publicId") UUID publicId);
}