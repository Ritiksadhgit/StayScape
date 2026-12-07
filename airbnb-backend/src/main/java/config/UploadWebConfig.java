package config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class UploadWebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // "file:uploads/" Spring Boot ko direct project folder ke andar dekhne ko bolta hai
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations("file:uploads/");
    }
}