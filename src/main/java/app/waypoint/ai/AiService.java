package app.waypoint.ai;

import app.waypoint.insights.InsightsService;
import app.waypoint.insights.InsightsService.PeriodStats;
import app.waypoint.insights.InsightsService.Trends;
import app.waypoint.planning.Calendar;
import app.waypoint.system.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * The AI helpers. Each one only <em>suggests</em>: nothing is saved until the person accepts it on screen,
 * through the normal endpoints.
 *
 * <p>In plain words: this class writes the questions and cleans up the answers. It never knows which model
 * answers: it asks {@link ModelSelector} for "the current model", which is the local Ollama model unless the
 * person opted in to OpenAI or Claude in Settings. Context is read from the local database and goes only to
 * that model.
 */
@Service
class AiService {

    record Recommended(String name, String note) {
    }

    static final List<Recommended> RECOMMENDED = List.of(
            new Recommended("qwen3.5:4b", "Best answers on an 8 GB Mac. About a 3.4 GB download."),
            new Recommended("qwen3.5:2b", "Lighter and faster, a little less careful. About a 2 GB download."));

    /** A cloud provider as the Settings page shows it. {@code configured} means its API key is set. */
    record CloudOption(AiProvider provider, String label, String model, boolean configured, String keyVariable) {
    }

    /**
     * Everything the Settings page and the AI buttons need.
     *
     * @param provider       the provider chosen in Settings (LOCAL by default)
     * @param answeredBy     who would answer right now (the chosen one, or LOCAL as fallback), null if nobody
     * @param activeModel    the model that would answer right now
     * @param running        local: Ollama answers
     * @param model          local: the Ollama model picked in Settings
     * @param modelInstalled local: that model is downloaded
     * @param problem        when not ready, one sentence on what to do
     */
    record Status(boolean enabled, AiProvider provider, AiProvider answeredBy, String activeModel, boolean running,
            String model, boolean modelInstalled, boolean ready, String problem, List<String> installedModels,
            List<Recommended> recommended, List<CloudOption> cloud) {
    }

    // --- what the model is asked to return (field names are what the model sees) ---

    record MilestoneDraft(String title, String targetDate) {
    }

    record SmartGoalDraft(String title, String description, String metricUnit, Double startValue, Double targetValue,
            String deadline, List<MilestoneDraft> milestones, String explanation) {
    }

    record BrainDumpAnswer(String kind, String title, String lifeArea, String when, String reason) {
    }

    record PickAnswer(long taskId, String reason) {
    }

    record Top3Answer(List<PickAnswer> picks, String note) {
    }

    // --- what the screens get back ---

    record BrainDumpSuggestion(String kind, String title, Long lifeAreaId, String when, String plannedDate,
            String backlogMonth, String reason) {
    }

    record Pick(long taskId, String title, String reason) {
    }

    record Top3(List<Pick> picks, String note) {
    }

    record VisionTileAnswer(int number, String affirmation, String imageIdea) {
    }

    record VisionAnswer(String theme, List<VisionTileAnswer> tiles) {
    }

    record VisionTileIdea(long goalId, String title, long lifeAreaId, String affirmation, String imageIdea) {
    }

    record VisionDesign(int year, String theme, List<VisionTileIdea> tiles) {
    }

    record Explanation(String period, String text) {
    }

    private final ModelSelector models;
    private final AiPreferences preferences;
    private final JdbcTemplate jdbc;
    private final InsightsService insights;
    private final Clock clock;

    AiService(ModelSelector models, AiPreferences preferences, JdbcTemplate jdbc, InsightsService insights,
            Clock clock) {
        this.models = models;
        this.preferences = preferences;
        this.jdbc = jdbc;
        this.insights = insights;
        this.clock = clock;
    }

    // ---------- status and settings ----------

    Status status() {
        boolean enabled = preferences.enabled();
        AiProvider chosen = preferences.provider();
        List<CloudOption> cloud = models.cloud().stream().map(m -> {
            LanguageModel.Status s = m.status();
            return new CloudOption(m.provider(), m.provider().label(), s.model(), s.running(), m.provider().keyVariable());
        }).toList();
        LanguageModel.Status local = models.local().status();
        if (!enabled) {
            return new Status(false, chosen, null, null, local.running(), local.model(), local.ready(), false,
                    "AI helpers are turned off. You can turn them on in Settings.", local.installedModels(),
                    RECOMMENDED, cloud);
        }
        // For a cloud choice this is the fallback chain, so it reports whoever would really answer.
        LanguageModel.Status active = chosen.isCloud() ? models.current().status() : local;
        return new Status(true, chosen, active.ready() ? active.provider() : null, active.ready() ? active.model() : null,
                local.running(), local.model(), local.ready(), active.ready(), active.problem(),
                local.installedModels(), RECOMMENDED, cloud);
    }

    /**
     * Saves the choices from Settings. Picking a cloud provider is the opt-in: the screen asks the person to
     * confirm first, and it is refused here unless that provider's API key is set.
     */
    Status update(Boolean enabled, String modelName, String provider) {
        if (enabled != null) preferences.setEnabled(enabled);
        if (modelName != null && !modelName.isBlank()) {
            if (!modelName.matches("[A-Za-z0-9._:/-]{1,100}")) throw new IllegalArgumentException("That model name looks wrong");
            preferences.setLocalModel(modelName.trim());
        }
        if (provider != null && !provider.isBlank()) {
            AiProvider p;
            try {
                p = AiProvider.valueOf(provider.strip().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Provider must be LOCAL, OPENAI or CLAUDE");
            }
            if (!models.isAvailable(p)) {
                throw new IllegalArgumentException(p.label() + " isn't set up. Set " + p.keyVariable()
                        + " before starting Waypoint.");
            }
            preferences.setProvider(p);
        }
        return status();
    }

    /** The model to ask, or a friendly reason why nobody can answer. */
    private LanguageModel readyModel() {
        if (!preferences.enabled()) throw new AiUnavailableException("AI helpers are turned off. You can turn them on in Settings.");
        LanguageModel model = models.current();
        LanguageModel.Status s = model.status();
        if (!s.ready()) throw new AiUnavailableException(s.problem());
        return model;
    }

    private <T> T ask(String system, String user, Class<T> type) {
        LanguageModel model = readyModel();
        try {
            return model.structured(system, user, type);
        } catch (RuntimeException e) {
            throw new AiUnavailableException("The AI couldn't answer this time. Please try again.", e);
        }
    }

    // ---------- 1. SMART goal helper ----------

    SmartGoalDraft smartGoal(String idea, Long lifeAreaId, Integer yearOrNull) {
        if (idea == null || idea.isBlank()) throw new IllegalArgumentException("Write your goal idea first");
        LocalDate today = LocalDate.now(clock);
        int year = yearOrNull == null ? today.getYear() : yearOrNull;
        String area = lifeAreaId == null ? null : areaName(lifeAreaId);
        String system = """
                You are a calm, practical goal coach inside a private planner app.
                Turn the person's rough idea into ONE SMART goal for the year %d.
                Rules:
                - title: at most 8 words, includes the number, e.g. "Run 500 km in %d".
                - metricUnit: a short unit such as km, books, sessions, kg, hours, %%.
                - startValue: where they are now, usually 0.
                - targetValue: the number to reach. For a one-off yes/no goal use 1 and metricUnit "done".
                - deadline: an ISO date (YYYY-MM-DD) in %d, default %d-12-31. Never before %s.
                - description: 2 or 3 short sentences: why it matters and the weekly habit that gets them there.
                - milestones: 3 or 4 checkpoints spread over the time left, each with a short title and an ISO targetDate.
                - explanation: one friendly sentence on what you made more specific.
                Keep their intent and their words where you can. Be realistic, not extreme.
                """.formatted(year, year, year, year, today);
        String user = (area == null ? "" : "Life area: " + area + "\n") + "Goal idea: " + idea.strip();
        SmartGoalDraft d = ask(system, user, SmartGoalDraft.class);
        String deadline = validDate(d.deadline(), LocalDate.of(year, 12, 31)).toString();
        List<MilestoneDraft> milestones = d.milestones() == null ? List.of() : d.milestones().stream()
                .filter(m -> m != null && m.title() != null && !m.title().isBlank())
                .limit(5)
                .map(m -> new MilestoneDraft(m.title().strip(), validDate(m.targetDate(), null) == null ? null
                        : validDate(m.targetDate(), null).toString()))
                .toList();
        return new SmartGoalDraft(nonBlank(d.title(), idea.strip()), d.description(),
                d.metricUnit() == null ? "" : d.metricUnit().strip(), d.startValue() == null ? 0.0 : d.startValue(),
                d.targetValue(), deadline, milestones, d.explanation());
    }

    // ---------- 2. Brain dump sorting ----------

    BrainDumpSuggestion brainDump(long entryId) {
        List<String> texts = jdbc.queryForList("select text from brain_dump_entry where id = ?", String.class, entryId);
        if (texts.isEmpty()) throw new NotFoundException("Brain dump entry", entryId);
        LocalDate today = LocalDate.now(clock);
        Map<String, Long> areas = areas();
        List<String> goals = jdbc.queryForList(
                "select title from goal where status = 'ACTIVE' and year = ? order by sort_order, id", String.class,
                today.getYear());
        String system = """
                You help someone sort quick notes from their brain dump in a private planner app.
                Decide what this note most likely is:
                - TASK: one concrete thing to do. Give a short action title starting with a verb.
                - GOAL: a bigger outcome to work toward over months. Give a short goal title.
                - NOTE: an idea, feeling or reminder to keep, with nothing to do now.
                lifeArea: one of %s, or empty if none fits.
                when (only for TASK): TODAY if it's urgent or tiny, THIS_MONTH for most tasks, NEXT_MONTH if it clearly waits.
                reason: one short sentence, in plain words, on why you chose this.
                Today is %s. Their current goals: %s.
                """.formatted(String.join(", ", areas.keySet()), today, goals.isEmpty() ? "none yet" : String.join("; ", goals));
        BrainDumpAnswer a = ask(system, "Note: " + texts.get(0).strip(), BrainDumpAnswer.class);

        String kind = upper(a.kind());
        if (!Set.of("TASK", "GOAL", "NOTE").contains(kind)) kind = "TASK";
        Long areaId = a.lifeArea() == null ? null : areas.entrySet().stream()
                .filter(e -> e.getKey().equalsIgnoreCase(a.lifeArea().strip())).map(Map.Entry::getValue)
                .findFirst().orElse(null);
        String when = null;
        String plannedDate = null;
        String backlogMonth = null;
        if (kind.equals("TASK")) {
            when = upper(a.when());
            switch (when) {
                case "TODAY" -> plannedDate = today.toString();
                case "NEXT_MONTH" -> backlogMonth = YearMonth.from(today).plusMonths(1).toString();
                default -> {
                    when = "THIS_MONTH";
                    backlogMonth = YearMonth.from(today).toString();
                }
            }
        }
        return new BrainDumpSuggestion(kind, nonBlank(a.title(), texts.get(0).strip()), areaId, when, plannedDate,
                backlogMonth, a.reason());
    }

    // ---------- 3. Today's top 3 ----------

    private record Candidate(long id, String title, String area, String goal, String plannedDate, boolean weekPriority) {
    }

    Top3 top3(LocalDate date) {
        String week = Calendar.weekOf(date);
        List<Candidate> candidates = jdbc.query("""
                select t.id, t.title, a.name, g.title, t.planned_date,
                       exists(select 1 from week_priority wp where wp.task_id = t.id and wp.week = ?)
                from task t
                left join life_area a on a.id = t.life_area_id
                left join milestone m on m.id = t.milestone_id
                left join goal g on g.id = m.goal_id
                where t.status in ('OPEN', 'IN_PROGRESS') and (
                      t.planned_date = ?
                   or (t.planned_date < ? and t.planned_date >= ?
                       and exists(select 1 from day_priority dp where dp.task_id = t.id and dp.day = t.planned_date))
                   or (t.planned_date is null and t.planned_week = ?)
                   or t.id in (select task_id from week_priority where week = ?))
                order by t.planned_date is null, t.planned_date, t.id
                limit 30""",
                (rs, i) -> new Candidate(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getString(5), rs.getBoolean(6)),
                week, date.toString(), date.toString(), date.minusDays(14).toString(), week, week);
        if (candidates.isEmpty()) {
            return new Top3(List.of(), "There's nothing planned for this day or week yet. Add a few tasks first.");
        }
        StringBuilder list = new StringBuilder();
        for (Candidate c : candidates) {
            list.append("- id ").append(c.id()).append(": ").append(c.title());
            if (c.area() != null) list.append(" [").append(c.area()).append("]");
            if (c.goal() != null) list.append(" (goal: ").append(c.goal()).append(")");
            if (c.weekPriority()) list.append(" (week top 5)");
            if (c.plannedDate() != null && c.plannedDate().compareTo(date.toString()) < 0) {
                list.append(" (unfinished from ").append(c.plannedDate()).append(")");
            }
            list.append('\n');
        }
        String system = """
                You help someone pick their top 3 tasks for %s (%s) in a private planner app.
                Choose up to 3 task ids from the list, most important first. Prefer:
                week top 5 tasks, tasks that move a goal forward, and unfinished tasks that keep slipping.
                Keep the mix realistic for one day. Only use ids from the list.
                reason: a few plain words for each pick. note: one short encouraging sentence.
                """.formatted(date, date.getDayOfWeek().getDisplayName(java.time.format.TextStyle.FULL, Locale.ENGLISH));
        Top3Answer a = ask(system, "Tasks:\n" + list, Top3Answer.class);

        Map<Long, Candidate> byId = new LinkedHashMap<>();
        candidates.forEach(c -> byId.put(c.id(), c));
        Set<Long> seen = new LinkedHashSet<>();
        List<Pick> picks = new ArrayList<>();
        for (PickAnswer p : a.picks() == null ? List.<PickAnswer>of() : a.picks()) {
            if (p != null && byId.containsKey(p.taskId()) && seen.add(p.taskId()) && picks.size() < 3) {
                picks.add(new Pick(p.taskId(), byId.get(p.taskId()).title(), p.reason()));
            }
        }
        return new Top3(picks, a.note());
    }

    // ---------- 4. Explain my trends ----------

    Explanation explain(InsightsService.Period period) {
        LanguageModel model = readyModel();
        Trends t = insights.trends(period, 6);
        String unit = period.name().toLowerCase(Locale.ROOT);
        Map<Long, String> areaNames = new LinkedHashMap<>();
        t.areas().forEach(a -> areaNames.put(a.id(), a.name()));

        StringBuilder facts = new StringBuilder("Oldest to newest; the last " + unit + " is still in progress.\n");
        for (PeriodStats p : t.periods()) {
            facts.append(p.label()).append(": tasks done ").append(p.tasksDone()).append(" of ").append(p.tasksPlanned())
                    .append(", week top-5 done ").append(p.prioritiesDone()).append(" of ").append(p.prioritiesSet())
                    .append(", routines ").append(p.routineRate() == null ? "n/a" : p.routineRate() + "%").append('\n');
        }
        t.routinesByArea().forEach(r -> facts.append("Routines in ").append(areaNames.getOrDefault(r.lifeAreaId(), "no area"))
                .append(": ").append(r.rates()).append('\n'));
        t.goals().stream().filter(g -> g.status().equals("ACTIVE")).forEach(g -> facts.append("Goal \"").append(g.title())
                .append("\" percent of target: ").append(g.percents()).append('\n'));

        String system = """
                You are a kind, honest coach looking at someone's own planner numbers, %s by %s.
                Write 3 to 5 short sentences in plain words, no lists, no markdown, no headings:
                what improved, what slipped, and one small, specific thing to try next %s.
                Use only the numbers given. Don't invent facts. Speak to them as "you".
                """.formatted(unit, unit, unit);
        try {
            String text = model.text(system, facts.toString());
            return new Explanation(unit, text == null ? "" : text.strip());
        } catch (RuntimeException e) {
            throw new AiUnavailableException("The AI couldn't answer this time. Please try again.", e);
        }
    }

    // ---------- 5. Vision board design ----------

    private record GoalLine(long id, String title, long areaId, String area, String description) {
    }

    /** Suggests a theme for the year and, for each goal, an affirmation and a picture idea. Nothing is saved. */
    VisionDesign vision(int year) {
        if (year < 2000 || year > 2100) throw new IllegalArgumentException("Pick a year between 2000 and 2100");
        List<GoalLine> goals = jdbc.query("""
                select g.id, g.title, g.life_area_id, a.name, g.description from goal g
                join life_area a on a.id = g.life_area_id
                where g.year = ? and g.status <> 'ABANDONED'
                order by a.sort_order, a.id, g.sort_order, g.id""",
                (rs, i) -> new GoalLine(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4), rs.getString(5)),
                year);
        if (goals.isEmpty()) throw new IllegalArgumentException("Add some goals for " + year + " first, then design the board");
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < goals.size(); i++) {
            GoalLine g = goals.get(i);
            list.append(i + 1).append(". [").append(g.area()).append("] ").append(g.title());
            if (g.description() != null && !g.description().isBlank()) {
                String d = g.description().strip();
                list.append(" (").append(d.length() > 160 ? d.substring(0, 160) + "…" : d).append(')');
            }
            list.append('\n');
        }
        String system = """
                You help someone design their personal vision board for %d in a private planner app.
                For EVERY numbered goal, return one tile with:
                - number: the goal's number.
                - affirmation: one short sentence in the present tense, first person, as if it is already true,
                  warm and believable, at most 12 words. Example: "I run three times a week and feel strong."
                - imageIdea: a concrete picture to look for, at most 10 words, e.g. "sunrise trail run by the sea".
                theme: a short theme for the year, at most 6 words, drawn from all the goals.
                No emojis. No markdown.
                """.formatted(year);
        VisionAnswer a = ask(system, "Goals:\n" + list, VisionAnswer.class);
        Map<Integer, VisionTileAnswer> byNumber = new LinkedHashMap<>();
        if (a.tiles() != null) {
            a.tiles().stream().filter(t -> t != null).forEach(t -> byNumber.putIfAbsent(t.number(), t));
        }
        List<VisionTileIdea> tiles = new ArrayList<>();
        for (int i = 0; i < goals.size(); i++) {
            GoalLine g = goals.get(i);
            VisionTileAnswer t = byNumber.get(i + 1);
            tiles.add(new VisionTileIdea(g.id(), g.title(), g.areaId(), t == null ? null : trimmed(t.affirmation()),
                    t == null ? null : trimmed(t.imageIdea())));
        }
        return new VisionDesign(year, trimmed(a.theme()), tiles);
    }

    private static String trimmed(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.strip().replaceAll("^\"|\"$", "").strip();
        return t.isEmpty() ? null : t.length() > 300 ? t.substring(0, 300) : t;
    }

    // ---------- helpers ----------

    private Map<String, Long> areas() {
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.query("select id, name from life_area where archived = 0 order by sort_order, id",
                rs -> {
                    out.put(rs.getString(2), rs.getLong(1));
                });
        return out;
    }

    private String areaName(long id) {
        List<String> names = jdbc.queryForList("select name from life_area where id = ?", String.class, id);
        return names.isEmpty() ? null : names.get(0);
    }

    private static LocalDate validDate(String text, LocalDate fallback) {
        if (text == null) return fallback;
        try {
            return LocalDate.parse(text.strip());
        } catch (DateTimeParseException e) {
            return fallback;
        }
    }

    private static String nonBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.strip();
    }

    private static String upper(String s) {
        return s == null ? "" : s.strip().toUpperCase(Locale.ROOT);
    }
}
