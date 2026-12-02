package at.bmd.service;

import io.nayuki.qrcodegen.QrCode;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import javax.imageio.ImageIO;

// pure QR-Code rendering (SVG/PNG); does not touch the database - persisting the result is the caller's job
@ApplicationScoped
public class InvoiceQRCodeService {

    private static final Logger LOG = Logger.getLogger(InvoiceQRCodeService.class);

    // create the QR-Code in SVG-String format
    public String createQRCode(String link) {
        QrCode qr = encodeQrCode(link);

        String qrCode = toSvgString(qr, 4);

        return qrCode;
    }

    // create the QR-Code as a Base64 encoded PNG string
    public String createQRCodeBase64(String link) {
        QrCode qr = encodeQrCode(link);

        BufferedImage image = toImage(qr, 10, 4);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            ImageIO.write(image, "png", out);
        } catch (IOException e) {
            LOG.errorf(e, "Error generating QR code image for link=%s", link);
            throw new WebApplicationException("Error generating QR Code image: " + e.getMessage(), e, Response.Status.INTERNAL_SERVER_ERROR);
        }

        return Base64.getEncoder().encodeToString(out.toByteArray());
    }

    // encode the given text into a QrCode, wrapping encoding errors as BAD_REQUEST
    private QrCode encodeQrCode(String link) {
        try {
            return QrCode.encodeText(link, QrCode.Ecc.MEDIUM);
        } catch (IllegalArgumentException e) {
            LOG.warnf(e, "Invalid input for QR code generation: link=%s", link);
            throw new WebApplicationException("Error generating QR Code: " + e.getMessage(), e, Response.Status.BAD_REQUEST);
        }
    }

    // rasterize the QR-Code into a PNG image
    private BufferedImage toImage(QrCode qr, int scale, int border) {
        int dimension = (qr.size + border * 2) * scale;
        BufferedImage image = new BufferedImage(dimension, dimension, BufferedImage.TYPE_INT_RGB);

        Graphics2D g = image.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, dimension, dimension);
        g.setColor(Color.BLACK);
        for (int y = 0; y < qr.size; y++) {
            for (int x = 0; x < qr.size; x++) {
                if (qr.getModule(x, y)) {
                    g.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
                }
            }
        }
        g.dispose();

        return image;
    }

    // create the SVG-QR-Code-String
    private String toSvgString(QrCode qr, int border) {
        StringBuilder sb = new StringBuilder();
        int dimension = qr.size + border * 2;
        sb.append("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 ")
                .append(dimension).append(" ").append(dimension).append("\">\n");
        sb.append("<rect width=\"100%\" height=\"100%\" fill=\"#FFFFFF\"/>\n");
        sb.append("<path d=\"");
        for (int y = 0; y < qr.size; y++) {
            for (int x = 0; x < qr.size; x++) {
                if (qr.getModule(x, y)) {
                    sb.append("M").append(x + border).append(",").append(y + border).append("h1v1h-1z ");
                }
            }
        }
        sb.append("\" fill=\"#000000\"/>\n");
        sb.append("</svg>\n");
        return sb.toString();
    }
}
