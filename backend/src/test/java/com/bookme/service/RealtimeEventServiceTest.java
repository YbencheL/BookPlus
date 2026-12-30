package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

class RealtimeEventServiceTest {

    @Test
    void subscribeAdminConfiguresTimeoutSendsConnectedEventAndCleansUpDeadEmitters() throws Exception {
        SseEmitter healthy = spy(new SseEmitter(RealtimeEventService.EMITTER_TIMEOUT_MS));
        SseEmitter failing = spy(new SseEmitter(RealtimeEventService.EMITTER_TIMEOUT_MS));
        AtomicReference<SseEmitter> next = new AtomicReference<>(healthy);

        RealtimeEventService service = new RealtimeEventService() {
            @Override
            SseEmitter createEmitter() {
                return next.get();
            }
        };

        SseEmitter first = service.subscribeAdmin();
        assertThat(first.getTimeout()).isEqualTo(30 * 60 * 1000L);
        assertThat(service.getConnectedClientCount()).isEqualTo(1);
        verify(healthy, times(1)).send(any(SseEmitter.SseEventBuilder.class));

        next.set(failing);
        service.subscribeAdmin();
        assertThat(service.getConnectedClientCount()).isEqualTo(2);

        doThrow(new IOException("broken pipe")).when(failing).send(any(SseEmitter.SseEventBuilder.class));

        service.publishAdminEvent("order_created", Map.of("orderNumber", "BM-2026-12345678"));

        assertThat(service.getConnectedClientCount()).isEqualTo(1);
        verify(healthy, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        verify(failing, times(2)).send(any(SseEmitter.SseEventBuilder.class));
    }

    @Test
    void subscribeAdminRemovesEmitterWhenInitialSendFails() throws Exception {
        SseEmitter broken = spy(new SseEmitter(RealtimeEventService.EMITTER_TIMEOUT_MS));
        doThrow(new IOException("client closed")).when(broken).send(any(SseEmitter.SseEventBuilder.class));

        RealtimeEventService service = new RealtimeEventService() {
            @Override
            SseEmitter createEmitter() {
                return broken;
            }
        };

        service.subscribeAdmin();

        assertThat(service.getConnectedClientCount()).isZero();
        verify(broken).complete();
    }

    @Test
    void publishAdminEventWaitsForAfterCommitWhenTransactionActive() throws Exception {
        SseEmitter emitter = spy(new SseEmitter(RealtimeEventService.EMITTER_TIMEOUT_MS));
        RealtimeEventService service = new RealtimeEventService() {
            @Override
            SseEmitter createEmitter() {
                return emitter;
            }
        };

        service.subscribeAdmin();
        verify(emitter, times(1)).send(any(SseEmitter.SseEventBuilder.class));

        TransactionSynchronizationManager.setActualTransactionActive(true);
        TransactionSynchronizationManager.initSynchronization();
        try {
            service.publishAdminEvent("stock_updated", Map.of("id", 1L));
            verify(emitter, times(1)).send(any(SseEmitter.SseEventBuilder.class));

            for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
                sync.afterCommit();
            }
            verify(emitter, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
            TransactionSynchronizationManager.setActualTransactionActive(false);
        }
    }

    @Test
    void publishAdminEventHandlesEmptyClientsAndNullPayloadSafely() throws Exception {
        RealtimeEventService service = new RealtimeEventService();
        service.publishAdminEvent("request_created", null);
        assertThat(service.getConnectedClientCount()).isZero();

        SseEmitter emitter = spy(new SseEmitter(RealtimeEventService.EMITTER_TIMEOUT_MS));
        RealtimeEventService activeService = new RealtimeEventService() {
            @Override
            SseEmitter createEmitter() {
                return emitter;
            }
        };
        activeService.subscribeAdmin();
        activeService.publishAdminEvent("request_created", null);
        verify(emitter, times(2)).send(any(SseEmitter.SseEventBuilder.class));
        verify(emitter, never()).complete();
    }
}
