package app.waypoint.system;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.time.LocalDate;

/** Stores calendar dates as ISO text (YYYY-MM-DD), so a day never shifts with the time zone. */
@Converter(autoApply = true)
public class LocalDateTextConverter implements AttributeConverter<LocalDate, String> {

    @Override
    public String convertToDatabaseColumn(LocalDate date) {
        return date == null ? null : date.toString();
    }

    @Override
    public LocalDate convertToEntityAttribute(String text) {
        return text == null || text.isBlank() ? null : LocalDate.parse(text);
    }
}
