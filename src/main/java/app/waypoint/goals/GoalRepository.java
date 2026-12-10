package app.waypoint.goals;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface GoalRepository extends JpaRepository<Goal, Long> {

    List<Goal> findByYearOrderBySortOrderAscIdAsc(int year);

    @Query("select distinct g.year from Goal g order by g.year")
    List<Integer> findYears();

    boolean existsByLifeAreaId(Long lifeAreaId);
}
