package com.dhara.compensation;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.compensation.service.CompensationCalculation;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class CompensationCalculationTest {
    @Test
    void valuesTheAffectedAreaAndUsesIndependentPercentageBases() {
        var rural=new CompensationCalculation.Rule(b("1.5"),b("100"),"ADJUSTED_WITH_ASSETS",b("12"),"BASE_LAND","OWNERSHIP_SHARE");
        var result=CompensationCalculation.calculate(b("0.25400241"),b("1000000.00"),b("12500"),rural);
        assertThat(result.baseLand()).isEqualByComparingTo("254002.41");
        assertThat(result.adjustedLand()).isEqualByComparingTo("381003.62");
        assertThat(result.solatium()).isEqualByComparingTo("393503.62");
        assertThat(result.additional()).isEqualByComparingTo("30480.29");
        assertThat(result.total()).isEqualByComparingTo("817487.53");
        assertThat(CompensationCalculation.calculate(b("0.25400241"),b("1000000"),b("12500.00"),rural)).isEqualTo(result);
        var alternative=new CompensationCalculation.Rule(b("1"),b("50"),"ADJUSTED_LAND",b("8"),"ADJUSTED_LAND","EQUAL_SHARE");
        assertThat(CompensationCalculation.calculate(b("1"),b("100"),b("30"),alternative).total()).isEqualByComparingTo("188.00");
    }

    @Test
    void reconcilesEveryPaisaAndRejectsInvalidInputs() {
        assertThat(CompensationCalculation.allocate(b("0.05"),List.of(b("60"),b("40")),"OWNERSHIP_SHARE"))
                .containsExactly(b("0.03"),b("0.02"));
        var equal=CompensationCalculation.allocate(b("0.02"),List.of(b("30"),b("30"),b("40")),"EQUAL_SHARE");
        assertThat(equal).containsExactly(b("0.01"),b("0.00"),b("0.01"));
        assertThat(CompensationCalculation.money(b("1.005"))).isEqualByComparingTo("1.01");
        assertThatThrownBy(() -> CompensationCalculation.money(b("-0.01"))).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> CompensationCalculation.allocate(b("10"),List.of(b("70"),b("40")),"OWNERSHIP_SHARE"))
                .isInstanceOf(InvalidRequestException.class);
    }

    private BigDecimal b(String value) { return new BigDecimal(value); }
}
