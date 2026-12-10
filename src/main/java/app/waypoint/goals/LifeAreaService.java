package app.waypoint.goals;

import app.waypoint.goals.GoalViews.LifeAreaView;
import app.waypoint.system.NotFoundException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class LifeAreaService {

    private final LifeAreaRepository areas;
    private final GoalRepository goals;

    LifeAreaService(LifeAreaRepository areas, GoalRepository goals) {
        this.areas = areas;
        this.goals = goals;
    }

    @Transactional(readOnly = true)
    List<LifeAreaView> all() {
        return areas.findAllByOrderBySortOrderAscIdAsc().stream().map(LifeAreaView::of).toList();
    }

    LifeAreaView create(String name, String color) {
        String clean = requireName(name);
        if (areas.existsByNameIgnoreCase(clean)) {
            throw new IllegalArgumentException("A life area called " + clean + " already exists");
        }
        int next = areas.findAllByOrderBySortOrderAscIdAsc().size() + 1;
        return LifeAreaView.of(areas.save(new LifeArea(clean, color == null ? "#6B7280" : color, next)));
    }

    LifeAreaView update(long id, String name, String color, Boolean archived) {
        LifeArea a = find(id);
        if (name != null) {
            String clean = requireName(name);
            if (!clean.equalsIgnoreCase(a.getName()) && areas.existsByNameIgnoreCase(clean)) {
                throw new IllegalArgumentException("A life area called " + clean + " already exists");
            }
            a.rename(clean);
        }
        if (color != null) {
            a.recolor(color);
        }
        if (archived != null) {
            a.setArchived(archived);
        }
        return LifeAreaView.of(a);
    }

    void move(long id, int direction) {
        LifeArea a = find(id);
        List<LifeArea> list = new ArrayList<>(areas.findAllByOrderBySortOrderAscIdAsc());
        int from = list.indexOf(a);
        int to = from + Integer.signum(direction);
        if (to < 0 || to >= list.size()) {
            return;
        }
        list.add(to, list.remove(from));
        for (int i = 0; i < list.size(); i++) {
            list.get(i).setSortOrder(i + 1);
        }
    }

    void delete(long id) {
        LifeArea a = find(id);
        if (goals.existsByLifeAreaId(id)) {
            throw new IllegalArgumentException("This life area has goals. Archive it instead, so its history stays.");
        }
        areas.delete(a);
    }

    private LifeArea find(long id) {
        return areas.findById(id).orElseThrow(() -> new NotFoundException("Life area", id));
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        return name.strip();
    }
}
