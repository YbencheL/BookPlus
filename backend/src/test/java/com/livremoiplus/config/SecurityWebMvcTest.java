package com.livremoiplus.config;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.livremoiplus.controller.AccountController;
import com.livremoiplus.controller.AuthController;
import com.livremoiplus.controller.AuthorController;
import com.livremoiplus.controller.BookController;
import com.livremoiplus.controller.BookImageController;
import com.livremoiplus.controller.OrderController;
import com.livremoiplus.dto.AuthorFacetDto;
import com.livremoiplus.dto.AuthResponse;
import com.livremoiplus.dto.PagedResponse;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.GoogleAuthException;
import com.livremoiplus.repository.AuthorRepository;
import com.livremoiplus.service.AccountService;
import com.livremoiplus.service.AuthService;
import com.livremoiplus.service.BookImageService;
import com.livremoiplus.service.BookService;
import com.livremoiplus.service.JwtService;
import com.livremoiplus.service.OrderService;
import com.livremoiplus.service.WishlistService;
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

@WebMvcTest(controllers = {
        OrderController.class, BookImageController.class, AuthController.class,
        AccountController.class, BookController.class, AuthorController.class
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
        UserDetails customer = User.withUsername("user@livremoi.ma").password("hash").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@livremoi.ma");
        when(userDetailsService.loadUserByUsername("user@livremoi.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        mockMvc.perform(get("/api/v1/admin/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Access denied"));
    }

    @Test
    void adminWithLowercaseBearerPrefixCanListAdminOrders() throws Exception {
        UserDetails admin = User.withUsername("admin@livremoi.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@livremoi.ma");
        when(userDetailsService.loadUserByUsername("admin@livremoi.ma")).thenReturn(admin);
        when(jwtService.isTokenValid("admin-jwt", admin)).thenReturn(true);
        when(orderService.getAllOrders()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/admin/orders")
                        .header(HttpHeaders.AUTHORIZATION, "bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void missingRequestParameterReturns400ApiError() throws Exception {
        UserDetails admin = User.withUsername("admin@livremoi.ma").password("hash").roles("ADMIN").build();
        when(jwtService.extractEmail("admin-jwt")).thenReturn("admin@livremoi.ma");
        when(userDetailsService.loadUserByUsername("admin@livremoi.ma")).thenReturn(admin);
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
                5L, "Salma", "salma@livremoi.ma", null, null, null,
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
        UserDetails customer = User.withUsername("user@livremoi.ma").password("").roles("USER").build();
        when(jwtService.extractEmail("user-jwt")).thenReturn("user@livremoi.ma");
        when(userDetailsService.loadUserByUsername("user@livremoi.ma")).thenReturn(customer);
        when(jwtService.isTokenValid("user-jwt", customer)).thenReturn(true);

        byte[] csvPayload = "id,title,authors,isbn,priceMad,bookUrl\n".getBytes(StandardCharsets.UTF_8);
        byte[] pdfPayload = "%PDF-1.4\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        when(wishlistService.exportFavoritesCsv("user@livremoi.ma")).thenReturn(csvPayload);
        when(wishlistService.exportFavoritesPdf("user@livremoi.ma")).thenReturn(pdfPayload);

        mockMvc.perform(get("/api/account/favorites/export"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/account/favorites/export")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"livremoiplus-favorites.csv\""))
                .andExpect(content().bytes(csvPayload));

        mockMvc.perform(get("/api/v1/account/favorites/export")
                        .param("format", "pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer user-jwt"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"livremoiplus-favorites.pdf\""))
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
}
