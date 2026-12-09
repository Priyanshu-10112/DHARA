package com.dhara.compensation.service;

import com.dhara.common.exception.InvalidRequestException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

public final class CompensationCalculation {
    private CompensationCalculation() {}

    public record Rule(BigDecimal multiplier,BigDecimal solatiumPercent,String solatiumBase,
                       BigDecimal additionalPercent,String additionalBase,String allocationRule) {}
    public record Breakdown(BigDecimal baseLand,BigDecimal adjustedLand,BigDecimal assets,BigDecimal solatium,BigDecimal additional) {
        public BigDecimal total() { return adjustedLand.add(assets).add(solatium).add(additional); }
    }

    public static BigDecimal money(BigDecimal amount) {
        if (amount.signum()<0) throw new InvalidRequestException("Monetary amounts cannot be negative.");
        return amount.setScale(2,RoundingMode.HALF_UP);
    }

    public static Breakdown calculate(BigDecimal hectares,BigDecimal rate,BigDecimal assets,Rule rule) {
        if (hectares.signum()<=0 || rate.signum()<=0 || rule.multiplier().signum()<=0) {
            throw new InvalidRequestException("Affected area, rate and multiplier must be positive.");
        }
        BigDecimal base=money(hectares.multiply(rate));
        BigDecimal adjusted=money(base.multiply(rule.multiplier()));
        BigDecimal assetValue=money(assets);
        BigDecimal solatiumBase=switch (rule.solatiumBase()) {
            case "ADJUSTED_LAND" -> adjusted;
            case "ADJUSTED_WITH_ASSETS" -> adjusted.add(assetValue);
            default -> throw new InvalidRequestException("Invalid solatium base.");
        };
        BigDecimal additionalBase=switch (rule.additionalBase()) {
            case "BASE_LAND" -> base;
            case "ADJUSTED_LAND" -> adjusted;
            default -> throw new InvalidRequestException("Invalid additional amount base.");
        };
        return new Breakdown(base,adjusted,assetValue,money(solatiumBase.multiply(rule.solatiumPercent()).movePointLeft(2)),
                money(additionalBase.multiply(rule.additionalPercent()).movePointLeft(2)));
    }

    public static List<BigDecimal> allocate(BigDecimal total,List<BigDecimal> shares,String method) {
        if (shares.isEmpty() || shares.stream().anyMatch(share -> share.signum()<=0)
                || shares.stream().reduce(BigDecimal.ZERO,BigDecimal::add).compareTo(new BigDecimal("100"))!=0) {
            throw new InvalidRequestException("Verified ownership shares must add up to 100% for every affected parcel.");
        }
        List<BigDecimal> result=new ArrayList<>();
        BigDecimal cumulative=BigDecimal.ZERO;
        BigDecimal previouslyAllocated=BigDecimal.ZERO.setScale(2);
        for (int index=0;index<shares.size();index++) {
            cumulative=cumulative.add(shares.get(index));
            BigDecimal target=switch (method) {
                case "OWNERSHIP_SHARE" -> money(total.multiply(cumulative).movePointLeft(2));
                case "EQUAL_SHARE" -> total.multiply(BigDecimal.valueOf(index+1)).divide(BigDecimal.valueOf(shares.size()),2,RoundingMode.HALF_UP);
                default -> throw new InvalidRequestException("Unsupported beneficiary allocation rule.");
            };
            result.add(target.subtract(previouslyAllocated));
            previouslyAllocated=target;
        }
        return List.copyOf(result);
    }
}
