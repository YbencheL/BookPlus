package com.livremoiplus.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.livremoiplus.exception.InvalidIsbnException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class IsbnUtilsTest {

    @Test
    void normalizesIsbn13WithHyphensAndSpaces() {
        assertThat(IsbnUtils.normalizeAndValidate(" 978-2-07-036822-8 "))
                .isEqualTo("9782070368228");
    }

    @Test
    void normalizesIsbn10AndUppercasesTrailingX() {
        assertThat(IsbnUtils.normalizeAndValidate("0-306-40615-x"))
                .isEqualTo("030640615X");
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "12345", "978207036822X", "abcdefghij", "97820703682281"})
    void rejectsInvalidIsbnValues(String rawIsbn) {
        assertThatThrownBy(() -> IsbnUtils.normalizeAndValidate(rawIsbn))
                .isInstanceOf(InvalidIsbnException.class);
    }

    @Test
    void normalizeIfValidReturnsEmptyForInvalidInput() {
        assertThat(IsbnUtils.normalizeIfValid("bad-isbn")).isEmpty();
        assertThat(IsbnUtils.normalizeIfValid("978-0-441-17271-9")).contains("9780441172719");
    }
}
