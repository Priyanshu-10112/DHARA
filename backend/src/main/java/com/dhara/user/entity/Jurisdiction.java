package com.dhara.user.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "jurisdictions")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Jurisdiction {
    public enum Type {
        COUNTRY, STATE, DIVISION, DISTRICT, TEHSIL, VILLAGE
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, unique = true, length = 64)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Type type;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Jurisdiction parent;
}
