package app.waypoint.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.context.EnvironmentAware;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * Makes sure the personal data folder exists before the database connects.
 *
 * <p>The folder comes from the {@code waypoint.data-dir} property. It must live outside the code
 * folder so personal data can never be committed to the repository.
 */
@Configuration(proxyBeanMethods = false)
class DataDirectory {

    static final String PROPERTY = "waypoint.data-dir";

    /** Runs before any other bean is created, so the folder is there when SQLite opens its file. */
    @Bean
    static BeanFactoryPostProcessor waypointDataDirectoryCreator() {
        return new Creator();
    }

    private static final class Creator implements BeanFactoryPostProcessor, EnvironmentAware {

        private Environment environment;

        @Override
        public void setEnvironment(Environment environment) {
            this.environment = environment;
        }

        @Override
        public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) {
            String dir = environment.getRequiredProperty(PROPERTY);
            try {
                Files.createDirectories(Path.of(dir));
            } catch (IOException e) {
                throw new UncheckedIOException("Could not create the Waypoint data folder at " + dir, e);
            }
        }
    }
}
