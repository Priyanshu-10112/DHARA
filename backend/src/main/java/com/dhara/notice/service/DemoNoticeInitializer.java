package com.dhara.notice.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
@Order(100)
@ConditionalOnProperty(name="dhara.notices.provision-demo",havingValue="true",matchIfMissing=true)
public class DemoNoticeInitializer implements ApplicationRunner {
    private final NoticeService notices;

    public DemoNoticeInitializer(NoticeService notices) { this.notices=notices; }

    @Override public void run(ApplicationArguments arguments) {
        notices.provision("DHARA-MP-2026-000001",true);
        notices.provision("DHARA-MP-2026-000002",false);
    }
}
