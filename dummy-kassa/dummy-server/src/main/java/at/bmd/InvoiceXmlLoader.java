package at.bmd;

import at.bmd.models.Invoice;
import jakarta.xml.bind.JAXBContext;
import jakarta.xml.bind.Unmarshaller;

import java.io.IOException;
import java.io.InputStream;

public class InvoiceXmlLoader {

    private static final String DATA_FOLDER = "data";

    private static final String[] FILES = new String[]{
            "Receipt_1_1_1058_20260707.XML",
            "Receipt_1_1_1059_20260707.XML",
            "Receipt_1_1_1060_20260707.XML",
            "Receipt_1_1_1061_20260707.XML",
            "Receipt_1_1_1062_20260707.XML",
            "Receipt_1_1_1063_20260707.XML",
            "Receipt_1_1_1064_20260707.XML",
            "Receipt_1_1_1065_20260707.XML",
            "Receipt_1_1_1066_20260707.XML"
    };

    public Invoice loadInvoice(int index) throws IOException {
        String file = FILES[index];
        try (InputStream is = Thread.currentThread().getContextClassLoader()
                .getResourceAsStream(DATA_FOLDER + "/" + file)) {
            if (is == null) {
                throw new IllegalStateException(
                        "XML file '" + file + "' not found in resource folder '" + DATA_FOLDER + "'");
            }
            return unmarshal(is);
        }
    }

    private Invoice unmarshal(InputStream inputStream) {
        try {
            JAXBContext context = JAXBContext.newInstance(Invoice.class);
            Unmarshaller unmarshaller = context.createUnmarshaller();
            return (Invoice) unmarshaller.unmarshal(inputStream);
        } catch (Exception e) {
            throw new IllegalStateException("Could not parse invoice XML", e);
        }
    }
}
