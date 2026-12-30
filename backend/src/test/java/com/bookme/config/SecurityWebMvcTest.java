package com.bookme.config;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.bookme.controller.AccountController;
import com.bookme.controller.AdminAnalyticsController;
import com.bookme.controller.AdminBookImportController;
import com.bookme.controller.AdminEventsController;
import com.bookme.controller.AuthController;
import com.bookme.controller.AuthorController;
import com.bookme.controller.BookController;
import com.bookme.controller.BookImageController;
import com.bookme.controller.BookRequestController;
import com.bookme.controller.NotificationController;
import com.bookme.controller.OrderController;
import com.bookme.controller.ReadingListController;
import com.bookme.controller.StockAlertController;
import com.bookme.dto.AdminAnalyticsDto;
import com.bookme.dto.AuthorFacetDto;
import com.bookme.dto.AuthResponse;
import com.bookme.dto.BookRequestDto;
import com.bookme.dto.IsbnLookupDto;
import com.bookme.dto.PagedResponse;
import com.bookme.dto.ReadingListDto;
import com.bookme.dto.StockAlertResponse;
import com.bookme.dto.UserProfileDto;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.BookRequestStatus;
import com.bookme.entity.UserRole;
import com.bookme.exception.GoogleAuthException;
import com.bookme.exception.InvalidIsbnException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.AuthorRepository;
import com.bookme.service.AccountService;
import com.bookme.service.AdminAnalyticsService;
import com.bookme.service.AuthService;
import com.bookme.service.BookImageService;
import com.bookme.service.BookImportService;
import com.bookme.service.BookRequestService;
import com.bookme.service.BookService;
import com.bookme.service.JwtService;
import com.bookme.service.NotificationService;
import com.bookme.service.OrderService;
import com.bookme.service.ReadingListService;
import com.bookme.service.RealtimeEventService;
import com.bookme.service.StockAlertService;
import com.bookme.service.WishlistService;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@WebMvcTest(controllers = {
        OrderController.class, BookImageController.class, AuthController.class,
        AccountController.class, BookController.class, AuthorController.class,
        StockAlertController.class, NotificationController.class, AdminAnalyticsController.class,
        ReadingListController.class, BookRequestController.class, AdminBookImportController.class,
        AdminEventsController.class
})
@Import(SecurityConfig.class)
class SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private BookImageService bookImageService;

    @MockitoBean
    private BookImportService bookImportService;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private AccountService accountService;

    @MockitoBean
    private WishlistService wishlistService;

    @MockitoBean
    private BookService bookService;

    @MockitoBean
    private AuthorRepository authorRepository;

    @MockitoBean
    private StockAlertService stockAlertService;

    @MockitoBean
    private NotificationService notificationService;

    @MockitoBean
    private AdminAnalyticsService adminAnalyticsService;

    @MockitoBean
    private ReadingListService readingListService;

    @MockitoBean
    private BookRequestService bookRequestService;

    @MockitoBean
    private RealtimeEventService realtimeEventService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserDetailsService userDetailsService;

    @Test
    void unauthenticatedAdminOrdersReturns401Utf8Json() throws Exception {
        mockMvc.perform(get("/api/v1/admin/orders"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().encoding("UTF-8"))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Authentication required"));
    }

    @Test
    void userRoleAccessingAdminOrdersReturns403Json() throws Exception {
        UserDetails customer = User.withUsername("user@bookme.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Access denied"));
    }

    @Test
    void adminWithLowercaseBearerPrefixCanListAdminOrders() throws Exception {
        UserDetails admin = User.withUsername("admin@bookme.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);
        when(orderService.getAllOrders()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/admin/orders")
                        .header(HttpHeaders.AUTHORIZATION, "bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void missingRequestParameterReturns400ApiError() throws Exception {
        UserDetails admin = User.withUsername("admin@bookme.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);

        MockMultipartFile file = new MockMultipartFile(
                "file", "cover.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00}
        );
        mockMvc.perform(multipart("/api/v1/admin/books/1/images")
                        .file(file)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Required request parameter 'imageType' is missing"));
    }

    @Test
    void googleLoginAliasesArePermittedAndReturn401OnInvalidToken() throws Exception {
        UserProfileDto profile = new UserProfileDto(
                5L, "Salma", "salma@bookme.ma", null, null, null,
                BookLanguage.FR, UserRole.USER, Instant.parse("2026-12-29T12:00:00Z")
        );
        when(authService.loginWithGoogle(any()))
                .thenReturn(new AuthResponse("google-jwt", "Bearer", 86_400_000L, profile));

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"ok-token\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("google-jwt"))
                .andExpect(jsonPath("$.tokenType").value("Bearer"));

        when(authService.loginWithGoogle(any()))
                .thenThrow(new GoogleAuthException("Google token audience mismatch"));

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idToken\":\"bad-token\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Google token audience mismatch"));
    }

    @Test
    void booksAndAuthorsAliasesArePublicAndDefaultToExpectedLimits() throws Exception {
        when(bookService.searchBooks(
                eq(null), eq(null), eq(null), eq(null), eq(null), eq(null), eq(null), eq(null), eq(null),
                eq("newest"), eq(0), eq(30)
        )).thenReturn(new PagedResponse<>(List.of(), 0, 30, 0, 0, true, false));
        when(bookService.searchExternalBooks("hyperion", 20)).thenReturn(List.of());
        when(authorRepository.findTopAuthorFacets(any())).thenReturn(List.of(
                new AuthorFacetDto(1L, "Dan Simmons", 4L)
        ));
        when(authorRepository.findAuthorFacetsByNamePattern(eq("%sim%"), any())).thenReturn(List.of(
                new AuthorFacetDto(1L, "Dan Simmons", 4L)
        ));

        mockMvc.perform(get("/api/books"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(30))
                .andExpect(jsonPath("$.hasNext").value(false));

        mockMvc.perform(get("/api/v1/books"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(30));

        mockMvc.perform(get("/api/books/search-external").param("q", "hyperion"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));

        mockMvc.perform(get("/api/authors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Dan Simmons"))
                .andExpect(jsonPath("$[0].bookCount").value(4));

        mockMvc.perform(get("/api/v1/authors").param("q", "Sim").param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Dan Simmons"));
    }

    @Test
    void favoritesExportSupportsCsvPdfAndRejectsJsonOrInvalidFormat() throws Exception {
        UserDetails customer = User.withUsername("user@bookme.ma").password("").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        byte[] csvPayload = "id,title,authors,isbn,priceMad,bookUrl\n".getBytes(StandardCharsets.UTF_8);
        byte[] pdfPayload = "%PDF-1.4\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        when(wishlistService.exportFavoritesCsv("user@bookme.ma")).thenReturn(csvPayload);
        when(wishlistService.exportFavoritesPdf("user@bookme.ma")).thenReturn(pdfPayload);

        mockMvc.perform(get("/api/account/favorites/export"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/account/favorites/export")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"bookme-favorites.csv\""))
                .andExpect(content().bytes(csvPayload));

        mockMvc.perform(get("/api/v1/account/favorites/export")
                        .param("format", "pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"bookme-favorites.pdf\""))
                .andExpect(content().bytes(pdfPayload));

        mockMvc.perform(get("/api/account/favorites/export")
                        .param("format", "json")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/account/favorites/export")
                        .param("format", "xml")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void stockAlertsGuestTrackingNotificationsAndAdminAnalyticsEnforceSecurity() throws Exception {
        when(stockAlertService.subscribe(1L, "reader@example.com"))
                .thenReturn(new StockAlertService.SubscribeResult(
                        new StockAlertResponse(1L, "reader@example.com", true), true
                ));

        mockMvc.perform(post("/api/v1/books/1/stock-alerts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"reader@example.com\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subscribed").value(true));

        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isUnauthorized());

        UserDetails customer = User.withUsername("user@bookme.ma").password("").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden());

        UserDetails admin = User.withUsername("admin@bookme.ma").password("").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);
        when(adminAnalyticsService.getAnalytics(5)).thenReturn(
                new AdminAnalyticsDto(4L, 1L, new BigDecimal("500.00"), 100L, 2L, List.of())
        );

        mockMvc.perform(get("/api/v1/admin/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalOrders").value(4))
                .andExpect(jsonPath("$.lowStockCount").value(2));
    }

    @Test
    void readingListsRequireAuthAndExportAttachmentHeaders() throws Exception {
        mockMvc.perform(get("/api/v1/reading-lists"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/reading-lists")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Sci-Fi\"}"))
                .andExpect(status().isUnauthorized());

        UserDetails customer = User.withUsername("user@bookme.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        ReadingListDto shelf = new ReadingListDto(
                1L, "Sci-Fi", "Top picks", Instant.parse("2026-12-29T12:00:00Z"), 0, List.of()
        );
        when(readingListService.getMyLists("user@bookme.ma")).thenReturn(List.of(shelf));
        when(readingListService.createList(eq("user@bookme.ma"), any())).thenReturn(shelf);
        byte[] pdfPayload = "%PDF-1.4\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        when(readingListService.exportList("user@bookme.ma", 1L, "pdf"))
                .thenReturn(new ReadingListService.ReadingListExport("bookme-sci-fi.pdf", "pdf", pdfPayload));

        mockMvc.perform(get("/api/v1/reading-lists")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Sci-Fi"));

        mockMvc.perform(post("/api/v1/reading-lists")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Sci-Fi\",\"description\":\"Top picks\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));

        mockMvc.perform(get("/api/v1/reading-lists/1/export")
                        .param("format", "pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"bookme-sci-fi.pdf\""))
                .andExpect(content().bytes(pdfPayload));

        mockMvc.perform(delete("/api/v1/reading-lists/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isNoContent());
    }

    @Test
    void bookRequestsAllowPublicPostAndProtectAdminQueue() throws Exception {
        BookRequestDto created = new BookRequestDto(
                5L, null, "Project Hail Mary", "Andy Weir", "9780593135204", "EN", null,
                "reader@example.com", BookRequestStatus.PENDING, Instant.parse("2026-12-29T12:00:00Z")
        );
        when(bookRequestService.submitRequest(any(), eq(null))).thenReturn(created);

        mockMvc.perform(post("/api/v1/book-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Project Hail Mary\",\"email\":\"reader@example.com\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5))
                .andExpect(jsonPath("$.status").value("PENDING"));

        mockMvc.perform(post("/api/v1/book-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Project Hail Mary\",\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/admin/book-requests"))
                .andExpect(status().isUnauthorized());

        UserDetails customer = User.withUsername("user@bookme.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/book-requests")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/book-requests/5/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IMPORTED\"}"))
                .andExpect(status().isForbidden());

        UserDetails admin = User.withUsername("admin@bookme.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);
        when(bookRequestService.getRequests(BookRequestStatus.PENDING)).thenReturn(List.of(created));
        BookRequestDto updated = new BookRequestDto(
                5L, null, "Project Hail Mary", "Andy Weir", "9780593135204", "EN", null,
                "reader@example.com", BookRequestStatus.IMPORTED, Instant.parse("2026-12-29T12:00:00Z")
        );
        when(bookRequestService.updateStatus(5L, BookRequestStatus.IMPORTED)).thenReturn(updated);

        mockMvc.perform(get("/api/v1/admin/book-requests")
                        .param("status", "PENDING")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5));

        mockMvc.perform(patch("/api/v1/admin/book-requests/5/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IMPORTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IMPORTED"));
    }

    @Test
    void isbnLookupEnforcesAdminSecurityAndReturnsExpectedStatuses() throws Exception {
        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup").param("isbn", "9780441172719"))
                .andExpect(status().isUnauthorized());

        UserDetails customer = User.withUsername("user@bookme.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup")
                        .param("isbn", "9780441172719")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden());

        UserDetails admin = User.withUsername("admin@bookme.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isBadRequest());

        when(bookImportService.lookupBookByIsbn("   "))
                .thenThrow(new InvalidIsbnException("ISBN must not be blank"));
        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup")
                        .param("isbn", "   ")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("ISBN must not be blank"));

        when(bookImportService.lookupBookByIsbn("9780000000000"))
                .thenThrow(new ResourceNotFoundException("No book metadata found for ISBN: 9780000000000"));
        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup")
                        .param("isbn", "9780000000000")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isNotFound());

        IsbnLookupDto preview = new IsbnLookupDto(
                "9780441172719",
                "0441172717",
                "Dune",
                List.of("Frank Herbert"),
                "Desert planet epic.",
                "Ace Books",
                896,
                1990,
                null,
                "https://covers.openlibrary.org/b/id/1-L.jpg"
        );
        when(bookImportService.lookupBookByIsbn("9780441172719")).thenReturn(preview);

        mockMvc.perform(get("/api/v1/admin/books/isbn-lookup")
                        .param("isbn", "9780441172719")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isbn13").value("9780441172719"))
                .andExpect(jsonPath("$.isbn10").value("0441172717"))
                .andExpect(jsonPath("$.title").value("Dune"))
                .andExpect(jsonPath("$.authors[0]").value("Frank Herbert"))
                .andExpect(jsonPath("$.synopsis").value("Desert planet epic."))
                .andExpect(jsonPath("$.publisher").value("Ace Books"))
                .andExpect(jsonPath("$.pageCount").value(896))
                .andExpect(jsonPath("$.publicationYear").value(1990))
                .andExpect(jsonPath("$.coverImageUrl").value("https://covers.openlibrary.org/b/id/1-L.jpg"));
    }

    @Test
    void adminEventsStreamEnforcesAdminRoleAndReturnsEventStream() throws Exception {
        mockMvc.perform(get("/api/v1/admin/events"))
                .andExpect(status().isUnauthorized());

        UserDetails customer = User.withUsername("user@bookme.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@bookme.ma");
        when(userDetailsService.loadUserByUsername("user@bookme.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden());

        UserDetails admin = User.withUsername("admin@bookme.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@bookme.ma");
        when(userDetailsService.loadUserByUsername("admin@bookme.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);

        SseEmitter emitter = new SseEmitter(30 * 60 * 1000L);
        when(realtimeEventService.subscribeAdmin()).thenReturn(emitter);

        mockMvc.perform(get("/api/v1/admin/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_EVENT_STREAM));

        emitter.complete();
    }
}
