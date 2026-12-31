package com.atulyam.pg.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findFirstByRole(User.Role role);
    List<User> findByStatusOrderByCreatedAtDesc(User.Status status);
    List<User> findByRoleOrderByCreatedAtDesc(User.Role role);
    long countByStatusAndRole(User.Status status, User.Role role);
}
