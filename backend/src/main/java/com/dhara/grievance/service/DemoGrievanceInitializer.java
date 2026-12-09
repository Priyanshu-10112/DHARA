package com.dhara.grievance.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
@Order(110)
@ConditionalOnProperty(name="dhara.grievances.provision-demo",havingValue="true",matchIfMissing=true)
public class DemoGrievanceInitializer implements ApplicationRunner {
    private final GrievanceService grievances;

    public DemoGrievanceInitializer(GrievanceService grievances) { this.grievances=grievances; }

    @Override public void run(ApplicationArguments args) { grievances.provision(); }
}
