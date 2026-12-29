package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.livremoiplus.dto.FavoriteExportItem;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class FavoritesPdfGeneratorTest {

    @Test
    void generatesValidPdf14WithAccurateXrefOffsetsAndFrenchAccents() {
        List<FavoriteExportItem> items = List.of(
                new FavoriteExportItem(1L, "L'Étranger", "Albert Camus", "9782070360024",
                        new BigDecimal("65.00"), "/books/1"),
                new FavoriteExportItem(2L, "Café, crème & déjà-vu à François", "Hélène Çetin", "9780140449266",
                        new BigDecimal("139.00"), "/books/2")
        );

        byte[] pdf = FavoritesPdfGenerator.generate(items, LocalDate.of(2026, 12, 29));
        String content = new String(pdf, StandardCharsets.ISO_8859_1);

        assertThat(content).startsWith("%PDF-1.4\n");
        assertThat(content).endsWith("%%EOF\n");
        assertThat(content).contains("LIVREMOI.MA");
        assertThat(content).contains("Saved Favorites Reading List");
        assertThat(content).contains("Exported: 2026-12-29");
        assertThat(content).contains("Saved books: 2");
        assertThat(content).contains("Estimated total: 204.00 MAD");
        assertThat(content).contains("0.800 0.000 0.000 rg");
        assertThat(content).contains("Page 1 of 1");
        // WinAnsi octal encoding for 'É' (0xC9 = 311)
        assertThat(content).contains("L'\\311tranger");
        assertThat(content).contains("Albert Camus");

        assertValidXrefTable(content);
    }

    @Test
    void handlesUnsupportedGlyphsGracefullyAndRendersEmptyList() {
        String encoded = FavoritesPdfGenerator.encodePdfWinAnsiString("Title (1) \\ \u4E2D\u6587");
        assertThat(encoded).isEqualTo("Title \\(1\\) \\\\ ??");

        byte[] emptyPdf = FavoritesPdfGenerator.generate(List.of(), LocalDate.of(2026, 12, 29));
        String content = new String(emptyPdf, StandardCharsets.ISO_8859_1);

        assertThat(content).startsWith("%PDF-1.4\n");
        assertThat(content).contains("Saved books: 0");
        assertThat(content).contains("Estimated total: 0.00 MAD");
        assertThat(content).contains("No saved favorites yet.");
        assertThat(content).contains("Page 1 of 1");
        assertValidXrefTable(content);
    }

    @Test
    void paginatesMoreThanThirtyBooksAcrossMultiplePages() {
        List<FavoriteExportItem> items = new ArrayList<>();
        for (int i = 1; i <= 35; i++) {
            items.add(new FavoriteExportItem(
                    (long) i,
                    "Book Volume " + i,
                    "Author " + i,
                    String.format("9780000000%03d", i),
                    new BigDecimal("100.00"),
                    "/books/" + i
            ));
        }

        byte[] pdf = FavoritesPdfGenerator.generate(items, LocalDate.of(2026, 12, 29));
        String content = new String(pdf, StandardCharsets.ISO_8859_1);

        assertThat(content).contains("/Count 2");
        assertThat(content).contains("Page 1 of 2");
        assertThat(content).contains("Page 2 of 2");
        assertThat(content).contains("Saved books: 35");
        assertThat(content).contains("Estimated total: 3,500.00 MAD");
        assertThat(content).contains("Book Volume 35");
        assertValidXrefTable(content);
    }

    private static void assertValidXrefTable(String content) {
        int startXrefMarker = content.lastIndexOf("startxref\n");
        assertThat(startXrefMarker).isPositive();
        int eofIndex = content.indexOf("\n%%EOF", startXrefMarker);
        int xrefOffset = Integer.parseInt(content.substring(startXrefMarker + "startxref\n".length(), eofIndex).trim());

        assertThat(content.substring(xrefOffset)).startsWith("xref\n");
        String[] lines = content.substring(xrefOffset).split("\n");
        String[] range = lines[1].trim().split(" ");
        int count = Integer.parseInt(range[1]);
        assertThat(count).isGreaterThan(4);

        assertThat(lines[2]).startsWith("0000000000 65535 f");
        for (int objId = 1; objId < count; objId++) {
            String entry = lines[2 + objId];
            int offset = Integer.parseInt(entry.substring(0, 10));
            assertThat(content.substring(offset))
                    .as("xref offset for object %d should point to '%d 0 obj'", objId, objId)
                    .startsWith(objId + " 0 obj\n");
        }
    }
}
