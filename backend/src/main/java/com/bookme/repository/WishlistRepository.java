package com.bookme.repository;

import com.bookme.entity.Wishlist;
import com.bookme.entity.WishlistId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WishlistRepository extends JpaRepository<Wishlist, WishlistId> {

    List<Wishlist> findAllByUserIdOrderByCreatedAtDesc(Long userId);
}
