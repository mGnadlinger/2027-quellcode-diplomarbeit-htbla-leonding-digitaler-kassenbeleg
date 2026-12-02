package at.bmd.service;

import at.bmd.models.Company;
import at.bmd.models.CustomElement;
import at.bmd.models.Personalization;
import at.bmd.models.dto.PersonalizationDto;
import at.bmd.models.enums.ElementAlignment;
import at.bmd.models.enums.ElementPosition;
import at.bmd.models.enums.ElementType;
import at.bmd.repository.PersonalizationRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class PersonalizationDtoServiceTest {

    @Inject
    PersonalizationDtoService personalizationDtoService;

    @Inject
    PersonalizationRepository personalizationRepository;

    @Transactional
    Long persistPersonalization() {
        return persistPersonalization(null);
    }

    @Transactional
    Long persistPersonalization(byte[] logo) {
        return persistPersonalization(logo, List.of());
    }

    @Transactional
    Long persistPersonalization(byte[] logo, List<CustomElement> customElements) {
        Company company = new Company();
        company.setName("Musterfirma GmbH");
        company.setStreet("Hauptstraße");
        company.setHouseNumber("1");
        company.setCity("Steyr");
        company.setPostalCode("4400");
        company.setCountry("AUT");
        company.setLogo(logo);

        Personalization personalization = new Personalization();
        personalization.setCompany(company);
        personalization.setAccentColor("#000000");
        personalization.setCustomElementsList(customElements);
        personalization.setShow_invoicePosition(true);
        personalization.setShow_unitPrice(true);
        personalization.setShow_taxLetter(true);

        personalizationRepository.persist(personalization);
        return personalization.getId();
    }

    private static byte[] pngBytes() throws IOException {
        BufferedImage image = new BufferedImage(2, 3, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    // minimal valid RIFF/WEBP header - only the first 12 bytes matter for isWebp() detection,
    // the rest is irrelevant filler since ImageIO has no WEBP reader to actually decode it
    private static byte[] webpBytes() {
        return new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P', 0, 0, 0, 0};
    }

    private static CustomElement customElement(boolean isEmpty, ElementPosition position, ElementType type,
                                                String textValue, ElementAlignment alignment) {
        CustomElement element = new CustomElement();
        element.setEmpty(isEmpty);
        element.setElementPosition(position);
        element.setElementType(type);
        element.setTextValue(textValue);
        element.setElementAlignment(alignment);
        return element;
    }

    @Test
    void toPersonalizationDto_withNullId_returnsNull() {
        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(null);

        assertNull(dto);
    }

    @Test
    void toPersonalizationDto_withUnknownId_returnsNull() {
        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(999999L);

        assertNull(dto);
    }

    @Test
    void toPersonalizationDto_withExistingId_mapsCompanyAndFlags() {
        Long id = persistPersonalization();

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        assertEquals("Musterfirma GmbH", dto.companyDto().name());
        assertEquals("#000000", dto.accentColor());
        assertEquals(true, dto.show_invoicePosition());
        assertEquals(true, dto.show_unitPrice());
        assertEquals(true, dto.show_taxLetter());
    }

    @Test
    void toPersonalizationDto_withPngLogo_wrapsItAsSvg() throws IOException {
        Long id = persistPersonalization(pngBytes());

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        String logo = dto.companyDto().logo();
        assertTrue(logo.startsWith("<svg"), "expected SVG markup, got: " + logo);
        assertTrue(logo.contains("data:image/png;base64,"), "expected an embedded PNG data URI, got: " + logo);
        assertTrue(logo.contains("viewBox=\"0 0 2 3\""), "expected the real 2x3 pixel dimensions in the viewBox, got: " + logo);
    }

    @Test
    void toPersonalizationDto_withSvgLogo_passesItThroughUnchanged() {
        String svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"1\" height=\"1\"/></svg>";
        Long id = persistPersonalization(svg.getBytes(StandardCharsets.UTF_8));

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        assertEquals(svg, dto.companyDto().logo());
    }

    @Test
    void toPersonalizationDto_withoutLogo_logoIsNull() {
        Long id = persistPersonalization();

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        assertNull(dto.companyDto().logo());
    }

    @Test
    void toPersonalizationDto_withWebpLogo_wrapsItAsSvgWithoutRealDimensions() {
        Long id = persistPersonalization(webpBytes());

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        String logo = dto.companyDto().logo();
        assertTrue(logo.startsWith("<svg"), "expected SVG markup, got: " + logo);
        assertTrue(logo.contains("data:image/webp;base64,"), "expected an embedded WEBP data URI, got: " + logo);
        assertTrue(logo.contains("viewBox=\"0 0 1 1\""), "expected the 1x1 placeholder viewBox, got: " + logo);
    }

    @Test
    void toPersonalizationDto_withUnrecognizedBytes_logoIsNullWithoutThrowing() {
        byte[] garbage = new byte[]{1, 2, 3, 4, 5};
        Long id = persistPersonalization(garbage);

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        assertNull(dto.companyDto().logo());
    }

    @Test
    void toPersonalizationDto_mapsCustomElementsListInOrder() {
        List<CustomElement> elements = List.of(
                customElement(false, ElementPosition.TOP, ElementType.TEXT, "Opening hours 8-17", ElementAlignment.CENTER),
                customElement(true, ElementPosition.BOTTOM_LEFT, ElementType.TEXT, null, ElementAlignment.LEFT)
        );
        Long id = persistPersonalization(null, elements);

        PersonalizationDto dto = personalizationDtoService.toPersonalizationDto(id);

        assertEquals(2, dto.customElementsListDto().size());
        assertEquals(false, dto.customElementsListDto().get(0).isEmpty());
        assertEquals(ElementPosition.TOP, dto.customElementsListDto().get(0).elementPosition());
        assertEquals("Opening hours 8-17", dto.customElementsListDto().get(0).textValue());
        assertEquals(true, dto.customElementsListDto().get(1).isEmpty());
        assertEquals(ElementPosition.BOTTOM_LEFT, dto.customElementsListDto().get(1).elementPosition());
    }
}
