package com.resume.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The dev profile must not name a database. With a built-in default, a local run that
 * only set a password reached the real Supabase project (practices review P3).
 */
class DevProfileConfigTest {

    private static Properties load(String file) {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource(file));
        return yaml.getObject();
    }

    @Test
    void theDevDatasourceUrlIsRequired_withNoBuiltInDefault() {
        assertThat(load("application-dev.yml").getProperty("spring.datasource.url"))
                .isEqualTo("${SPRING_DATASOURCE_URL}");
    }

    @Test
    void noProfileNamesADatabaseHost() {
        for (String file : new String[] {"application.yml", "application-dev.yml", "application-docker.yml"}) {
            assertThat(String.valueOf(load(file).getProperty("spring.datasource.url")))
                    .as(file).doesNotContain("supabase.co").doesNotContain("pooler.supabase.com");
        }
    }
}
