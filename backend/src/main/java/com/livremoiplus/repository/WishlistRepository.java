package com.livremoiplus.repository;

import com.livremoiplus.entity.Wishlist;
import com.livremoiplus.entity.WishlistId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WishlistRepository extends JpaRepository<Wishlist, WishlistId> {

    List<Wishlist> findAllByUserIdOrderByCreatedAtDesc(Long userId);
}
