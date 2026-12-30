package com.bookme.service;

import com.bookme.dto.CategoryDto;
import com.bookme.entity.Category;
import com.bookme.repository.CategoryRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<CategoryDto> getAllCategories() {
        return categoryRepository.findAllByOrderByNameAsc().stream()
                .map(CategoryService::toDto)
                .toList();
    }

    static CategoryDto toDto(Category category) {
        Long parentId = category.getParent() != null ? category.getParent().getId() : null;
        return new CategoryDto(category.getId(), category.getName(), category.getSlug(), parentId);
    }
}
