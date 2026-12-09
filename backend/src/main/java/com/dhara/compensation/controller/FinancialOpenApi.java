package com.dhara.compensation.controller;

import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.media.StringSchema;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class FinancialOpenApi {
    @Bean
    OpenApiCustomizer financialActorHeader() {
        return api -> api.getPaths().forEach((path,item) -> item.readOperationsMap().forEach((method,operation) -> {
            var tags=operation.getTags();
            if (tags!=null && (tags.contains("Simulated compensation") || tags.contains("Simulated rehabilitation"))
                    && (method==PathItem.HttpMethod.POST || path.endsWith("/my"))) {
                operation.addParametersItem(new Parameter().in("header").name("X-Demo-User-Id").required(true)
                        .description("Selected fictional demonstration actor").schema(new StringSchema().example("3")));
            }
        }));
    }
}
