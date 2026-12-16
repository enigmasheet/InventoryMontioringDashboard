package com.imd.inventory.notification;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Enables the scheduled low-stock monitor. */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
