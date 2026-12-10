package app.waypoint.ai;

import java.util.List;

/** The local language model. One implementation talks to Ollama; tests use a fake. */
interface LocalModel {

    /** Whether the model server is running, and which models are installed in it. */
    record Status(boolean running, List<String> installedModels) {
    }

    Status status();

    /** Asks for an answer in the shape of {@code type}; the output is constrained to its JSON schema. */
    <T> T structured(String model, String system, String user, Class<T> type);

    /** Asks for a short plain-text answer. */
    String text(String model, String system, String user);
}
