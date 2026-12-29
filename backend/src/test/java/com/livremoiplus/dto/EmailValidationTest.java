package com.livremoiplus.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.livremoiplus.entity.BookLanguage;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class EmailValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @ParameterizedTest
    @ValueSource(strings = {
            "user@example.com",
            "USER@EXAMPLE.COM",
            "first.last+tag@sub.domain.ma",
            "reader_42@livremoi.co.uk"
    })
    void acceptsValidEmails(String email) {
        RegisterRequest register = new RegisterRequest(
                "Yassine", email, "StrongPass123", null, null, BookLanguage.FR
        );
        LoginRequest login = new LoginRequest(email, "StrongPass123");

        assertThat(validator.validate(register)).isEmpty();
        assertThat(validator.validate(login)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "",
            "   ",
            "plainaddress",
            "user@domain",
            "user@domain.c",
            "@example.com",
            "user@.com",
            "user name@example.com",
            " user@example.com",
            "user@example.com ",
            "user@@example.com"
    })
    void rejectsInvalidEmailsAndWhitespace(String email) {
        RegisterRequest register = new RegisterRequest(
                "Yassine", email, "StrongPass123", null, null, BookLanguage.FR
        );
        LoginRequest login = new LoginRequest(email, "StrongPass123");

        Set<ConstraintViolation<RegisterRequest>> registerViolations = validator.validate(register);
        Set<ConstraintViolation<LoginRequest>> loginViolations = validator.validate(login);

        assertThat(registerViolations)
                .extracting(v -> v.getPropertyPath().toString())
                .contains("email");
        assertThat(loginViolations)
                .extracting(v -> v.getPropertyPath().toString())
                .contains("email");
    }

    @Test
    void usesClearMessageForInvalidFormatAndDefinesSharedRegex() {
        assertThat(RegisterRequest.EMAIL_REGEX).isEqualTo(LoginRequest.EMAIL_REGEX);

        LoginRequest login = new LoginRequest("not-an-email", "StrongPass123");
        Set<ConstraintViolation<LoginRequest>> violations = validator.validate(login);

        assertThat(violations)
                .extracting(ConstraintViolation::getMessage)
                .contains("Please enter a valid email address");
    }
}
