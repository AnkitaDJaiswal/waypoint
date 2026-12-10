package app.waypoint.goals;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A part of life, such as Health or Career. Every goal belongs to one. */
@Entity
@Table(name = "life_area")
class LifeArea {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String color;
    private int sortOrder;
    private boolean archived;

    protected LifeArea() {
    }

    LifeArea(String name, String color, int sortOrder) {
        this.name = name;
        this.color = color;
        this.sortOrder = sortOrder;
    }

    Long getId() { return id; }
    String getName() { return name; }
    String getColor() { return color; }
    int getSortOrder() { return sortOrder; }
    boolean isArchived() { return archived; }

    void rename(String name) { this.name = name; }
    void recolor(String color) { this.color = color; }
    void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    void setArchived(boolean archived) { this.archived = archived; }
}
