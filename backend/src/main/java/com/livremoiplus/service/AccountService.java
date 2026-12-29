package com.livremoiplus.service;

import com.livremoiplus.dto.CreateAddressRequest;
import com.livremoiplus.dto.UpdateProfileRequest;
import com.livremoiplus.dto.UserAddressDto;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserAddress;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.UserAddressRepository;
import com.livremoiplus.repository.UserRepository;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final UserRepository userRepository;
    private final UserAddressRepository userAddressRepository;

    @Transactional
    public UserProfileDto updateProfile(String userEmail, UpdateProfileRequest request) {
        User user = loadUser(userEmail);
        user.setFullName(request.fullName().trim());
        user.setPhone(normalizeBlank(request.phone()));
        user.setCity(normalizeBlank(request.city()));
        if (request.preferredLanguage() != null) {
            user.setPreferredLanguage(request.preferredLanguage());
        }
        User saved = userRepository.save(user);
        return AuthService.toProfileDto(saved);
    }

    @Transactional(readOnly = true)
    public List<UserAddressDto> getAddresses(String userEmail) {
        User user = loadUser(userEmail);
        return userAddressRepository.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId()).stream()
                .map(AccountService::toAddressDto)
                .toList();
    }

    @Transactional
    public UserAddressDto addAddress(String userEmail, CreateAddressRequest request) {
        User user = loadUser(userEmail);
        boolean hasExisting = userAddressRepository.existsByUserId(user.getId());
        boolean makeDefault = request.isDefault() || !hasExisting;

        if (makeDefault && hasExisting) {
            userAddressRepository.clearDefaultForUser(user.getId());
        }

        UserAddress saved = userAddressRepository.save(UserAddress.builder()
                .user(user)
                .label(request.label().trim())
                .recipientName(request.recipientName().trim())
                .phone(request.phone().trim())
                .city(request.city().trim())
                .region(normalizeBlank(request.region()))
                .zipCode(normalizeBlank(request.zipCode()))
                .addressLine(request.addressLine().trim())
                .isDefault(makeDefault)
                .build());

        return toAddressDto(saved);
    }

    @Transactional
    public UserAddressDto setDefaultAddress(String userEmail, Long addressId) {
        User user = loadUser(userEmail);
        UserAddress address = userAddressRepository.findByIdAndUserId(addressId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + addressId));

        if (!Boolean.TRUE.equals(address.getIsDefault())) {
            userAddressRepository.clearDefaultForUser(user.getId());
            address.setIsDefault(Boolean.TRUE);
            address = userAddressRepository.save(address);
        }
        return toAddressDto(address);
    }

    @Transactional
    public void deleteAddress(String userEmail, Long addressId) {
        User user = loadUser(userEmail);
        UserAddress address = userAddressRepository.findByIdAndUserId(addressId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + addressId));
        userAddressRepository.delete(address);
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private static UserAddressDto toAddressDto(UserAddress address) {
        return new UserAddressDto(
                address.getId(),
                address.getLabel(),
                address.getRecipientName(),
                address.getPhone(),
                address.getCity(),
                address.getRegion(),
                address.getZipCode(),
                address.getAddressLine(),
                Boolean.TRUE.equals(address.getIsDefault()),
                address.getCreatedAt()
        );
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
