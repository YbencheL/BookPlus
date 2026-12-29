package com.livremoiplus.exception;

import org.springframework.security.core.AuthenticationException;

public class GoogleAuthException extends AuthenticationException {

    public GoogleAuthException(String message) {
        super(message);
    }

    public GoogleAuthException(String message, Throwable cause) {
        super(message, cause);
    }
}
