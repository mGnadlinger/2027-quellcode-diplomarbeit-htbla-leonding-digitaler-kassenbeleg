package at.bmd.service;

import at.bmd.models.CustomElement;
import at.bmd.models.Personalization;
import at.bmd.models.dto.CompanyDto;
import at.bmd.models.dto.CustomElementDto;
import at.bmd.models.dto.PersonalizationDto;
import at.bmd.models.enums.ElementSize;
import at.bmd.repository.PersonalizationRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Iterator;
import java.util.List;
import java.util.stream.Collectors;

@ApplicationScoped
public class PersonalizationDtoService {

    private static final Logger LOG = Logger.getLogger(PersonalizationDtoService.class);

    @Inject
    PersonalizationRepository personalizationRepository;


    // returns null if personalizationId is null or doesn't resolve to a Personalization
    // (e.g. an invoice created before its personalization was set up)
    public PersonalizationDto toPersonalizationDto(Long personalizationId) {

        if (personalizationId == null) {
            return null;
        }

        Personalization personalization = personalizationRepository.findById(personalizationId);

        if (personalization == null) {
            LOG.warnf("toPersonalizationDto: no personalization found for personalizationId=%s", personalizationId);
            return null;
        }

        // Company.logo holds the raw logo bytes as uploaded (PNG/JPEG/GIF/WEBP/SVG - the frontend
        // allows all of them); logo is always normalized to an SVG string here (see toSvgString),
        // logoBase64 stays the plain Base64 encoding of the original upload
        byte[] logoBytes = personalization.getCompany().getLogo();
        String logo = logoBytes == null ? null : toSvgString(logoBytes);
        String logoBase64 = logoBytes == null ? null : Base64.getEncoder().encodeToString(logoBytes);

        CompanyDto companyDto = new CompanyDto(
                logo,
                logoBase64,
                personalization.getCompany().getName(),
                personalization.getCompany().getStreet(),
                personalization.getCompany().getHouseNumber(),
                personalization.getCompany().getCity(),
                personalization.getCompany().getPostalCode(),
                personalization.getCompany().getCountry(),
                personalization.getCompany().getWebsite(),
                personalization.getCompany().getEmail(),
                personalization.getCompany().getPhone(),
                personalization.getCompany().getAdditionalText(),
                personalization.getCompany().getTaxNumber(),
                personalization.getCompany().getVatId()
                );

        List<CustomElement> customElements = personalization.getCustomElementsList() != null ? personalization.getCustomElementsList() : List.of();
        List<CustomElementDto> customElementDtos = customElements.stream()
                .map(c -> {
                    // like Company.logo: imageValue holds the raw uploaded bytes, normalized to an
                    // SVG string here too; imageValueBase64 stays the plain Base64 of the upload
                    byte[] imageBytes = c.getImageValue();
                    String imageValue = imageBytes == null ? null : toSvgString(imageBytes);
                    String imageValueBase64 = imageBytes == null ? null : Base64.getEncoder().encodeToString(imageBytes);

                    return new CustomElementDto(
                            c.isEmpty(),
                            c.getElementPosition(),
                            c.getElementType(),
                            c.getTextValue(),
                            imageValue,
                            imageValueBase64,
                            c.getElementAlignment(),
                            c.getElementSize() != null ? c.getElementSize() : ElementSize.MEDIUM
                    );
                })
                .collect(Collectors.toList());

        return new PersonalizationDto(
                companyDto,
                personalization.getAccentColor(),
                customElementDtos,
                personalization.isShow_invoicePosition(),
                personalization.isShow_unitPrice(),
                personalization.isShow_taxLetter()
        );
    }

    // Normalizes an uploaded logo/custom-element image (any of the frontend's allowed formats -
    // PNG, JPEG, GIF, WEBP or SVG) into a self-contained SVG string, so it can be sent to the
    // frontend and rendered directly via [innerHTML], the same way the QR-Code SVG is rendered
    // (see InvoiceQRCodeService.createQRCode). Raster formats are wrapped in an
    // <svg><image href="data:..."/></svg>; SVG uploads pass through as-is. There's no stored
    // content-type for the original upload, so the format has to be detected from the bytes.
    private String toSvgString(byte[] bytes) {
        if (bytes.length == 0) {
            return null;
        }

        try (ImageInputStream iis = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (iis != null) {
                Iterator<ImageReader> readers = ImageIO.getImageReaders(iis);
                if (readers.hasNext()) {
                    ImageReader reader = readers.next();
                    try {
                        reader.setInput(iis);
                        int width = reader.getWidth(0);
                        int height = reader.getHeight(0);
                        String[] mimeTypes = reader.getOriginatingProvider().getMIMETypes();
                        String mimeType = mimeTypes.length > 0 ? mimeTypes[0] : "application/octet-stream";
                        return wrapRasterAsSvg(Base64.getEncoder().encodeToString(bytes), mimeType, width, height);
                    } finally {
                        reader.dispose();
                    }
                }
            }
        } catch (IOException | RuntimeException e) {
            // catches both IOException (I/O failure reading the stream) and RuntimeException
            // (ImageIO readers can throw e.g. IndexOutOfBoundsException/IllegalArgumentException
            // on malformed image bytes) so a corrupt upload falls back to the SVG/null path below
            // instead of bubbling up as an uncaught 500
            LOG.warnf(e, "Failed to inspect uploaded image (%d bytes), falling back to treating it as SVG text", bytes.length);
        }

        // ImageIO has no built-in WEBP reader - browsers decode WEBP natively though, so it can
        // still be embedded as-is; without a decoder here the real pixel dimensions aren't known,
        // so a 1x1 viewBox is used and the browser scales/fits the image within it at render time
        if (isWebp(bytes)) {
            return wrapRasterAsSvg(Base64.getEncoder().encodeToString(bytes), "image/webp", 1, 1);
        }

        String text = new String(bytes, StandardCharsets.UTF_8).trim();
        if (text.startsWith("<svg") || text.startsWith("<?xml")) {
            return text;
        }

        LOG.warnf("Uploaded image (%d bytes) is neither a decodable raster format nor SVG markup", bytes.length);
        return null;
    }

    private String wrapRasterAsSvg(String base64, String mimeType, int width, int height) {
        return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 " + width + " " + height + "\">"
                + "<image width=\"" + width + "\" height=\"" + height + "\" href=\"data:" + mimeType + ";base64," + base64 + "\"/>"
                + "</svg>";
    }

    private boolean isWebp(byte[] bytes) {
        return bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
    }

}
