

package com.airbnb.airbnb_backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootApplication(scanBasePackages = {
        "com.airbnb.airbnb_backend",
        "config",
        "entity",
        "repository",
        "service",
        "controller"
})
 @EntityScan(basePackages = "entity")
@EnableJpaRepositories(basePackages = "repository")
public class AirbnbBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(AirbnbBackendApplication.class, args);
    }
}
