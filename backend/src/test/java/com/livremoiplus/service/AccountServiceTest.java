package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.CreateAddressRequest;
import com.livremoiplus.dto.UpdateProfileRequest;
import com.livremoiplus.dto.UserAddressDto;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserAddress;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.UserAddressRepository;
import com.livremoiplus.repository.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AccountServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserAddressRepository userAddressRepository;

    @InjectMocks
    private AccountService accountService;

    private final User user = User.builder()
            .id(1L)
            .fullName("Amina Old")
            .email("amina@livremoi.ma")
            .passwordHash("hash")
            .preferredLanguage(BookLanguage.FR)
            .role(UserRole.USER)
            .createdAt(Instant.parse("2026-12-29T13:00:00Z"))
            .build();

    @Test
    void updateProfileUpdatesAllowedFieldsAndReturnsProfileDto() {
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserProfileDto updated = accountService.updateProfile(
                "Amina@LivreMoi.ma",
                new UpdateProfileRequest("  Amina New  ", " +212611223344 ", " Rabat ", BookLanguage.AR)
        );

        assertThat(updated.fullName()).isEqualTo("Amina New");
        assertThat(updated.phone()).isEqualTo("+212611223344");
        assertThat(updated.city()).isEqualTo("Rabat");
        assertThat(updated.preferredLanguage()).isEqualTo(BookLanguage.AR);
        assertThat(updated.role()).isEqualTo(UserRole.USER);
    }

    @Test
    void getAddressesReturnsMappedList() {
        UserAddress addr = UserAddress.builder()
                .id(5L)
                .user(user)
                .label("Home")
                .recipientName("Amina")
                .phone("+212611223344")
                .city("Casablanca")
                .region("Casablanca-Settat")
                .zipCode("20000")
                .addressLine("6 rue Kawakib")
                .isDefault(Boolean.TRUE)
                .createdAt(Instant.parse("2026-12-29T13:00:00Z"))
                .build();
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(userAddressRepository.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(1L)).thenReturn(List.of(addr));

        List<UserAddressDto> addresses = accountService.getAddresses("amina@livremoi.ma");

        assertThat(addresses).hasSize(1);
        assertThat(addresses.getFirst().isDefault()).isTrue();
        assertThat(addresses.getFirst().city()).isEqualTo("Casablanca");
        assertThat(addresses.getFirst().region()).isEqualTo("Casablanca-Settat");
        assertThat(addresses.getFirst().zipCode()).isEqualTo("20000");
    }

    @Test
    void addAddressWithIsDefaultTrueClearsPreviousDefaultBeforeSaving() {
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(userAddressRepository.existsByUserId(1L)).thenReturn(true);
        when(userAddressRepository.save(any(UserAddress.class))).thenAnswer(inv -> {
            UserAddress a = inv.getArgument(0);
            a.setId(9L);
            return a;
        });

        UserAddressDto created = accountService.addAddress(
                "amina@livremoi.ma",
                new CreateAddressRequest("Office", "Amina", "+212611223344", "Rabat", " Rabat-Salé-Kénitra ", " 10000 ", "3 ave Atlas", true)
        );

        assertThat(created.id()).isEqualTo(9L);
        assertThat(created.isDefault()).isTrue();
        assertThat(created.region()).isEqualTo("Rabat-Salé-Kénitra");
        assertThat(created.zipCode()).isEqualTo("10000");

        InOrder order = inOrder(userAddressRepository);
        order.verify(userAddressRepository).clearDefaultForUser(1L);
        order.verify(userAddressRepository).save(any(UserAddress.class));
    }

    @Test
    void setDefaultAddressEnforcesOwnershipAndClearsPreviousDefault() {
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(userAddressRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountService.setDefaultAddress("amina@livremoi.ma", 99L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(userAddressRepository, never()).clearDefaultForUser(any());

        UserAddress nonDefault = UserAddress.builder()
                .id(7L).user(user).label("Work").recipientName("Amina").phone("+2126")
                .city("Rabat").addressLine("3 ave Atlas").isDefault(Boolean.FALSE).build();
        when(userAddressRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(nonDefault));
        when(userAddressRepository.save(nonDefault)).thenReturn(nonDefault);

        UserAddressDto result = accountService.setDefaultAddress("amina@livremoi.ma", 7L);

        assertThat(result.isDefault()).isTrue();
        InOrder order = inOrder(userAddressRepository);
        order.verify(userAddressRepository).clearDefaultForUser(1L);
        order.verify(userAddressRepository).save(nonDefault);
    }

    @Test
    void deleteAddressEnforcesOwnership() {
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(userAddressRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountService.deleteAddress("amina@livremoi.ma", 99L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(userAddressRepository, never()).delete(any());

        UserAddress owned = UserAddress.builder()
                .id(7L).user(user).label("Work").recipientName("Amina").phone("+2126")
                .city("Rabat").addressLine("3 ave Atlas").isDefault(Boolean.FALSE).build();
        when(userAddressRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(owned));

        accountService.deleteAddress("amina@livremoi.ma", 7L);
        verify(userAddressRepository).delete(owned);
    }
}
