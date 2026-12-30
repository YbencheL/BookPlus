package com.bookme.controller;

import com.bookme.service.RealtimeEventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequiredArgsConstructor
@Tag(name = "Admin Events", description = "Real-time Server-Sent Events stream for admin dashboard updates")
public class AdminEventsController {

    private final RealtimeEventService realtimeEventService;

    @GetMapping(value = "/api/v1/admin/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Subscribe to real-time admin SSE updates")
    public SseEmitter streamAdminEvents() {
        return realtimeEventService.subscribeAdmin();
    }
}
