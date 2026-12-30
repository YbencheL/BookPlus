package com.bookme.service;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Service
@Slf4j
public class RealtimeEventService {

    static final long EMITTER_TIMEOUT_MS = 30 * 60 * 1000L;

    private final CopyOnWriteArrayList<SseEmitter> adminEmitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribeAdmin() {
        SseEmitter emitter = createEmitter();
        adminEmitters.add(emitter);

        emitter.onCompletion(() -> adminEmitters.remove(emitter));
        emitter.onTimeout(() -> {
            adminEmitters.remove(emitter);
            emitter.complete();
        });
        emitter.onError(ex -> adminEmitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("status", "connected", "timestamp", Instant.now().toString()),
                            MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException ex) {
            adminEmitters.remove(emitter);
            emitter.complete();
        }

        return emitter;
    }

    public void publishAdminEvent(String type, Object payload) {
        Object safePayload = payload != null ? payload : Map.of();
        if (TransactionSynchronizationManager.isActualTransactionActive()
                && TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    broadcast(type, safePayload);
                }
            });
            return;
        }
        broadcast(type, safePayload);
    }

    private void broadcast(String type, Object payload) {
        if (adminEmitters.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : adminEmitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name(type)
                        .data(payload, MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                adminEmitters.remove(emitter);
                log.debug("Removed disconnected SSE admin client on event '{}': {}", type, ex.getMessage());
            }
        }
    }

    SseEmitter createEmitter() {
        return new SseEmitter(EMITTER_TIMEOUT_MS);
    }

    int getConnectedClientCount() {
        return adminEmitters.size();
    }
}
