package app.waypoint.system;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Sends browser routes such as {@code /today} or {@code /goals/2027} to the React app,
 * so reloading a page or opening a bookmark works.
 */
@Controller
class SpaForwardingController {

    @GetMapping({"/", "/{a:[^.]*}", "/{a:[^.]*}/{b:[^.]*}", "/{a:[^.]*}/{b:[^.]*}/{c:[^.]*}"})
    String forward() {
        return "forward:/index.html";
    }
}
