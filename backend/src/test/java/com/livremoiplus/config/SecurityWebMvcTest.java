package com.livremoiplus.config;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.livremoiplus.controller.BookImageController;
import com.livremoiplus.controller.OrderController;
import com.livremoiplus.service.BookImageService;
import com.livremoiplus.service.JwtService;
import com.livremoiplus.service.OrderService;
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

@WebMvcTest(controllers = {OrderController.class, BookImageController.class})
@Import(SecurityConfig.class)
class SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private BookImageService bookImageService;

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
}
