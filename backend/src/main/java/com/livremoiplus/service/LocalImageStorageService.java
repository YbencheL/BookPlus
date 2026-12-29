package com.livremoiplus.service;

import com.livremoiplus.exception.InvalidFileException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
@Slf4j
public class LocalImageStorageService {

    public static final String PUBLIC_URL_PREFIX = "/uploads/books/";
    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;

    private static final Map<String, Set<String>> ALLOWED_EXTENSIONS_BY_MIME = Map.of(
            "image/jpeg", Set.of("jpg", "jpeg"),
            "image/png", Set.of("png"),
            "image/webp", Set.of("webp")
    );

    private final Path booksDir;

    public LocalImageStorageService(@Value("${app.upload.dir:uploads}") String uploadDir) {
        Path baseDir = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.booksDir = baseDir.resolve("books").normalize();
        if (!this.booksDir.startsWith(baseDir)) {
            throw new IllegalStateException("Invalid upload directory configuration");
        }
    }

    public String storeBookImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidFileException("Image file must not be empty");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new InvalidFileException("Image file must not exceed 5 MB");
        }

        String contentType = normalizeContentType(file.getContentType());
        Set<String> allowedExtensions = contentType != null ? ALLOWED_EXTENSIONS_BY_MIME.get(contentType) : null;
        if (allowedExtensions == null) {
            throw new InvalidFileException("Unsupported image content type. Allowed types: JPEG, PNG, WebP");
        }

        String extension = extractExtension(file.getOriginalFilename());
        if (extension == null || !allowedExtensions.contains(extension)) {
            throw new InvalidFileException(
                    "Invalid or mismatched image file extension. Allowed extensions: jpg, jpeg, png, webp"
            );
        }

        validateMagicBytes(file, contentType);

        String filename = UUID.randomUUID() + "." + extension;
        Path targetPath = booksDir.resolve(filename).normalize();
        if (!targetPath.startsWith(booksDir)) {
            throw new InvalidFileException("Invalid target file path");
        }

        try {
            Files.createDirectories(booksDir);
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store uploaded book image", ex);
        }

        return PUBLIC_URL_PREFIX + filename;
    }

    public void deleteByPublicUrl(String imageUrl) {
        if (imageUrl == null || !imageUrl.startsWith(PUBLIC_URL_PREFIX)) {
            return;
        }
        String filename = imageUrl.substring(PUBLIC_URL_PREFIX.length());
        if (filename.isBlank() || filename.contains("/") || filename.contains("\\") || filename.contains("..")) {
            log.warn("Refusing to delete suspicious image path: {}", imageUrl);
            return;
        }

        Path targetPath = booksDir.resolve(filename).normalize();
        if (!targetPath.startsWith(booksDir)) {
            log.warn("Refusing to delete path outside upload directory: {}", imageUrl);
            return;
        }

        try {
            boolean deleted = Files.deleteIfExists(targetPath);
            if (!deleted) {
                log.warn("Uploaded image file not found on disk during delete: {}", targetPath);
            }
        } catch (IOException ex) {
            log.warn("Failed to delete uploaded image file {}: {}", targetPath, ex.getMessage());
        }
    }

    private static String normalizeContentType(String rawContentType) {
        if (rawContentType == null || rawContentType.isBlank()) {
            return null;
        }
        int semicolonIndex = rawContentType.indexOf(';');
        String baseType = semicolonIndex >= 0 ? rawContentType.substring(0, semicolonIndex) : rawContentType;
        return baseType.trim().toLowerCase(Locale.ROOT);
    }

    private static String extractExtension(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return null;
        }
        int lastSlash = Math.max(originalFilename.lastIndexOf('/'), originalFilename.lastIndexOf('\\'));
        String baseName = lastSlash >= 0 ? originalFilename.substring(lastSlash + 1) : originalFilename;
        int dotIndex = baseName.lastIndexOf('.');
        if (dotIndex <= 0 || dotIndex == baseName.length() - 1) {
            return null;
        }
        return baseName.substring(dotIndex + 1).trim().toLowerCase(Locale.ROOT);
    }

    private static void validateMagicBytes(MultipartFile file, String contentType) {
        byte[] header = new byte[12];
        int bytesRead;
        try (InputStream inputStream = file.getInputStream()) {
            bytesRead = inputStream.readNBytes(header, 0, header.length);
        } catch (IOException ex) {
            throw new InvalidFileException("Failed to read uploaded image header");
        }

        boolean valid = switch (contentType) {
            case "image/jpeg" -> bytesRead >= 3
                    && (header[0] & 0xFF) == 0xFF
                    && (header[1] & 0xFF) == 0xD8
                    && (header[2] & 0xFF) == 0xFF;
            case "image/png" -> bytesRead >= 8
                    && (header[0] & 0xFF) == 0x89
                    && header[1] == 0x50
                    && header[2] == 0x4E
                    && header[3] == 0x47
                    && header[4] == 0x0D
                    && header[5] == 0x0A
                    && header[6] == 0x1A
                    && header[7] == 0x0A;
            case "image/webp" -> bytesRead >= 12
                    && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                    && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P';
            default -> false;
        };

        if (!valid) {
            throw new InvalidFileException("Uploaded file content does not match declared image type");
        }
    }
}
