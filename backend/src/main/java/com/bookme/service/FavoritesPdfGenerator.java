package com.bookme.service;

import com.bookme.dto.FavoriteExportItem;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CharsetEncoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

public final class FavoritesPdfGenerator {

    private static final float PAGE_WIDTH = 595f;
    private static final float PAGE_HEIGHT = 842f;
    private static final float MARGIN_X = 36f;
    private static final float CONTENT_WIDTH = PAGE_WIDTH - (MARGIN_X * 2f);
    private static final float HEADER_ROW_HEIGHT = 22f;
    private static final float DATA_ROW_HEIGHT = 24f;
    private static final int ROWS_FIRST_PAGE = 25;
    private static final int ROWS_NEXT_PAGE = 29;

    private static final float COL_INDEX_X = MARGIN_X;
    private static final float COL_TITLE_X = MARGIN_X + 28f;
    private static final float COL_AUTHOR_X = MARGIN_X + 228f;
    private static final float COL_ISBN_X = MARGIN_X + 363f;
    private static final float COL_PRICE_X = MARGIN_X + 451f;

    private static final int MAX_TITLE_CHARS = 38;
    private static final int MAX_AUTHOR_CHARS = 24;
    private static final int MAX_ISBN_CHARS = 15;

    private static final Charset WIN_ANSI = Charset.forName("windows-1252");

    private FavoritesPdfGenerator() {
    }

    public static byte[] generate(List<FavoriteExportItem> items) {
        return generate(items, LocalDate.now());
    }

    public static byte[] generate(List<FavoriteExportItem> items, LocalDate exportDate) {
        return generate(items, exportDate, "Saved Favorites Reading List",
                "No saved favorites yet. Browse bookme.ma to build your reading list.");
    }

    public static byte[] generate(List<FavoriteExportItem> items, LocalDate exportDate, String listTitle) {
        String safeTitle = (listTitle == null || listTitle.isBlank()) ? "Reading List" : listTitle.trim();
        return generate(items, exportDate, safeTitle,
                "No books in this reading list yet. Browse bookme.ma to add titles.");
    }

    private static byte[] generate(
            List<FavoriteExportItem> items,
            LocalDate exportDate,
            String subtitle,
            String emptyMessage
    ) {
        List<FavoriteExportItem> safeItems = items != null ? items : List.of();
        LocalDate safeDate = exportDate != null ? exportDate : LocalDate.now();
        BigDecimal totalPrice = safeItems.stream()
                .map(FavoriteExportItem::priceMad)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        List<List<FavoriteExportItem>> pages = paginate(safeItems);
        int totalPages = pages.size();
        int totalObjects = 4 + (totalPages * 2);

        List<String> objects = new ArrayList<>(totalObjects);
        // Object 1: Catalog
        objects.add("<< /Type /Catalog /Pages 2 0 R >>");

        // Object 2: Pages
        StringBuilder kids = new StringBuilder();
        for (int i = 0; i < totalPages; i++) {
            int pageObjId = 6 + (i * 2);
            if (i > 0) {
                kids.append(' ');
            }
            kids.append(pageObjId).append(" 0 R");
        }
        objects.add("<< /Type /Pages /Kids [" + kids + "] /Count " + totalPages + " >>");

        // Objects 3 & 4: Fonts (WinAnsiEncoding for French/Latin accents)
        objects.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        objects.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

        int runningIndex = 1;
        for (int pageIndex = 0; pageIndex < totalPages; pageIndex++) {
            List<FavoriteExportItem> pageItems = pages.get(pageIndex);
            String stream = buildPageStream(
                    pageItems,
                    runningIndex,
                    pageIndex + 1,
                    totalPages,
                    safeDate,
                    safeItems.size(),
                    totalPrice,
                    subtitle,
                    emptyMessage
            );
            runningIndex += pageItems.size();

            byte[] streamBytes = stream.getBytes(StandardCharsets.US_ASCII);
            int contentObjId = 5 + (pageIndex * 2);
            objects.add("<< /Length " + streamBytes.length + " >>\nstream\n" + stream + "\nendstream");
            objects.add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
                    + "/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                    + "/Contents " + contentObjId + " 0 R >>");
        }

        return assemblePdf(objects);
    }

    private static List<List<FavoriteExportItem>> paginate(List<FavoriteExportItem> items) {
        if (items.isEmpty()) {
            return List.of(List.of());
        }
        List<List<FavoriteExportItem>> pages = new ArrayList<>();
        int offset = 0;
        boolean firstPage = true;
        while (offset < items.size()) {
            int capacity = firstPage ? ROWS_FIRST_PAGE : ROWS_NEXT_PAGE;
            int end = Math.min(offset + capacity, items.size());
            pages.add(items.subList(offset, end));
            offset = end;
            firstPage = false;
        }
        return pages;
    }

    private static String buildPageStream(
            List<FavoriteExportItem> pageItems,
            int startIndex,
            int pageNumber,
            int totalPages,
            LocalDate exportDate,
            int totalBooks,
            BigDecimal totalPrice,
            String subtitle,
            String emptyMessage
    ) {
        StringBuilder sb = new StringBuilder(4096);

        // #CC0000 red top accent bar
        sb.append("0.800 0.000 0.000 rg\n");
        sb.append(String.format(Locale.US, "0 %.1f %.1f 12 re f\n", PAGE_HEIGHT - 12f, PAGE_WIDTH));

        float tableTopY;
        if (pageNumber == 1) {
            drawText(sb, "/F2", 22, 0.067f, 0.067f, 0.067f, MARGIN_X, 792f, "BOOKS & ME");
            drawText(sb, "/F1", 11, 0.333f, 0.333f, 0.333f, MARGIN_X, 773f, truncate(subtitle, 72));

            // Summary bar (#F5F5F5 fill, #E5E5E5 border)
            sb.append("0.961 0.961 0.961 rg\n");
            sb.append("0.898 0.898 0.898 RG\n0.5 w\n");
            sb.append(String.format(Locale.US, "%.1f 728.0 %.1f 28.0 re B\n", MARGIN_X, CONTENT_WIDTH));

            drawText(sb, "/F1", 9, 0.267f, 0.267f, 0.267f, MARGIN_X + 12f, 739f,
                    "Exported: " + exportDate);
            drawText(sb, "/F2", 9, 0.067f, 0.067f, 0.067f, MARGIN_X + 185f, 739f,
                    "Saved books: " + totalBooks);
            drawText(sb, "/F2", 9, 0.800f, 0.000f, 0.000f, MARGIN_X + 355f, 739f,
                    "Estimated total: " + formatPrice(totalPrice) + " MAD");

            tableTopY = 710f;
        } else {
            drawText(sb, "/F2", 10, 0.067f, 0.067f, 0.067f, MARGIN_X, 804f,
                    "BOOKS & ME  \u2022  " + truncate(subtitle, 56) + " (continued)");
            tableTopY = 786f;
        }

        // #111111 table header
        float headerBottomY = tableTopY - HEADER_ROW_HEIGHT;
        sb.append("0.067 0.067 0.067 rg\n");
        sb.append(String.format(Locale.US, "%.1f %.1f %.1f %.1f re f\n",
                MARGIN_X, headerBottomY, CONTENT_WIDTH, HEADER_ROW_HEIGHT));

        float headerTextY = headerBottomY + 7f;
        drawText(sb, "/F2", 8, 1f, 1f, 1f, COL_INDEX_X + 6f, headerTextY, "#");
        drawText(sb, "/F2", 8, 1f, 1f, 1f, COL_TITLE_X + 4f, headerTextY, "TITLE");
        drawText(sb, "/F2", 8, 1f, 1f, 1f, COL_AUTHOR_X + 4f, headerTextY, "AUTHOR(S)");
        drawText(sb, "/F2", 8, 1f, 1f, 1f, COL_ISBN_X + 4f, headerTextY, "ISBN");
        drawText(sb, "/F2", 8, 1f, 1f, 1f, COL_PRICE_X + 4f, headerTextY, "PRICE (MAD)");

        if (pageItems.isEmpty()) {
            float emptyBottomY = headerBottomY - 36f;
            sb.append("1.000 1.000 1.000 rg\n");
            sb.append(String.format(Locale.US, "%.1f %.1f %.1f 36.0 re f\n",
                    MARGIN_X, emptyBottomY, CONTENT_WIDTH));
            drawText(sb, "/F1", 10, 0.400f, 0.400f, 0.400f, COL_TITLE_X + 4f, emptyBottomY + 14f,
                    emptyMessage);
            drawLine(sb, MARGIN_X, emptyBottomY, MARGIN_X + CONTENT_WIDTH, emptyBottomY);
        } else {
            float rowTopY = headerBottomY;
            for (int i = 0; i < pageItems.size(); i++) {
                FavoriteExportItem item = pageItems.get(i);
                float rowBottomY = rowTopY - DATA_ROW_HEIGHT;

                // Alternating #FFFFFF / #F5F5F5 zebra fill
                if (i % 2 == 1) {
                    sb.append("0.961 0.961 0.961 rg\n");
                } else {
                    sb.append("1.000 1.000 1.000 rg\n");
                }
                sb.append(String.format(Locale.US, "%.1f %.1f %.1f %.1f re f\n",
                        MARGIN_X, rowBottomY, CONTENT_WIDTH, DATA_ROW_HEIGHT));

                float textY = rowBottomY + 8f;
                drawText(sb, "/F1", 8, 0.400f, 0.400f, 0.400f, COL_INDEX_X + 6f, textY,
                        String.valueOf(startIndex + i));
                drawText(sb, "/F2", 8.5f, 0.067f, 0.067f, 0.067f, COL_TITLE_X + 4f, textY,
                        truncate(nullSafe(item.title()), MAX_TITLE_CHARS));
                drawText(sb, "/F1", 8, 0.267f, 0.267f, 0.267f, COL_AUTHOR_X + 4f, textY,
                        truncate(nullSafe(item.authors()), MAX_AUTHOR_CHARS));
                drawText(sb, "/F1", 7.8f, 0.333f, 0.333f, 0.333f, COL_ISBN_X + 4f, textY,
                        truncate(nullSafe(item.isbn()), MAX_ISBN_CHARS));
                drawText(sb, "/F2", 8.5f, 0.067f, 0.067f, 0.067f, COL_PRICE_X + 10f, textY,
                        item.priceMad() != null ? formatPrice(item.priceMad()) : "-");

                drawLine(sb, MARGIN_X, rowBottomY, MARGIN_X + CONTENT_WIDTH, rowBottomY);
                rowTopY = rowBottomY;
            }
        }

        // Footer divider and text
        drawLine(sb, MARGIN_X, 46f, MARGIN_X + CONTENT_WIDTH, 46f);
        drawText(sb, "/F1", 8, 0.400f, 0.400f, 0.400f, MARGIN_X, 31f,
                "Page " + pageNumber + " of " + totalPages + "  \u2022  bookme.ma");

        return sb.toString();
    }

    private static void drawLine(StringBuilder sb, float x1, float y1, float x2, float y2) {
        sb.append("0.898 0.898 0.898 RG\n0.5 w\n");
        sb.append(String.format(Locale.US, "%.1f %.1f m %.1f %.1f l S\n", x1, y1, x2, y2));
    }

    private static void drawText(
            StringBuilder sb, String fontKey, float size,
            float r, float g, float b, float x, float y, String text
    ) {
        sb.append(String.format(Locale.US, "%.3f %.3f %.3f rg\n", r, g, b));
        sb.append(String.format(Locale.US, "BT %s %.1f Tf %.1f %.1f Td (", fontKey, size, x, y));
        sb.append(encodePdfWinAnsiString(text));
        sb.append(") Tj ET\n");
    }

    static String encodePdfWinAnsiString(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        CharsetEncoder encoder = WIN_ANSI.newEncoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);

        StringBuilder out = new StringBuilder(input.length() * 2);
        for (int i = 0; i < input.length(); ) {
            int codePoint = input.codePointAt(i);
            i += Character.charCount(codePoint);

            if (codePoint == '\r' || codePoint == '\n' || codePoint == '\t') {
                out.append(' ');
                continue;
            }

            String glyph = new String(Character.toChars(codePoint));
            byte[] encoded = tryEncodeWinAnsi(encoder, glyph);
            if (encoded == null) {
                String decomposed = Normalizer.normalize(glyph, Normalizer.Form.NFD)
                        .replaceAll("\\p{M}+", "");
                encoded = tryEncodeWinAnsi(encoder, decomposed);
            }
            if (encoded == null || encoded.length == 0) {
                out.append('?');
                continue;
            }

            for (byte raw : encoded) {
                int unsigned = raw & 0xFF;
                if (unsigned == '\\' || unsigned == '(' || unsigned == ')') {
                    out.append('\\').append((char) unsigned);
                } else if (unsigned < 0x20 || unsigned >= 0x7F) {
                    out.append(String.format(Locale.ROOT, "\\%03o", unsigned));
                } else {
                    out.append((char) unsigned);
                }
            }
        }
        return out.toString();
    }

    private static byte[] tryEncodeWinAnsi(CharsetEncoder encoder, String text) {
        if (text.isEmpty()) {
            return new byte[0];
        }
        try {
            encoder.reset();
            ByteBuffer buffer = encoder.encode(CharBuffer.wrap(text));
            byte[] bytes = new byte[buffer.remaining()];
            buffer.get(bytes);
            return bytes;
        } catch (CharacterCodingException ex) {
            return null;
        }
    }

    private static byte[] assemblePdf(List<String> objects) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(8192);
        writeAscii(out, "%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n");

        int[] offsets = new int[objects.size() + 1];
        for (int i = 0; i < objects.size(); i++) {
            offsets[i + 1] = out.size();
            writeAscii(out, (i + 1) + " 0 obj\n");
            writeAscii(out, objects.get(i));
            writeAscii(out, "\nendobj\n");
        }

        int xrefOffset = out.size();
        writeAscii(out, "xref\n");
        writeAscii(out, "0 " + (objects.size() + 1) + "\n");
        writeAscii(out, "0000000000 65535 f \n");
        for (int i = 1; i <= objects.size(); i++) {
            writeAscii(out, String.format(Locale.US, "%010d 00000 n \n", offsets[i]));
        }

        writeAscii(out, "trailer\n");
        writeAscii(out, "<< /Size " + (objects.size() + 1) + " /Root 1 0 R >>\n");
        writeAscii(out, "startxref\n");
        writeAscii(out, xrefOffset + "\n");
        writeAscii(out, "%%EOF\n");
        return out.toByteArray();
    }

    private static void writeAscii(ByteArrayOutputStream out, String value) {
        // Binary header comment contains bytes > 127; ISO_8859_1 preserves exact single-byte values
        out.writeBytes(value.getBytes(StandardCharsets.ISO_8859_1));
    }

    private static String formatPrice(BigDecimal price) {
        DecimalFormatSymbols symbols = DecimalFormatSymbols.getInstance(Locale.US);
        DecimalFormat formatter = new DecimalFormat("#,##0.00", symbols);
        return formatter.format(price.setScale(2, RoundingMode.HALF_UP));
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value.trim();
    }

    private static String truncate(String value, int maxLength) {
        if (value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, Math.max(0, maxLength - 3)).trim() + "...";
    }
}
