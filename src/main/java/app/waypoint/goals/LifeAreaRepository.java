package app.waypoint.goals;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface LifeAreaRepository extends JpaRepository<LifeArea, Long> {

    List<LifeArea> findAllByOrderBySortOrderAscIdAsc();

    boolean existsByNameIgnoreCase(String name);
}
