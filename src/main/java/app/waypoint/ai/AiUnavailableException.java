package app.waypoint.ai;

/** The AI can't help right now: off, not running, model missing, no API key, or no usable answer. */
class AiUnavailableException extends RuntimeException {

    AiUnavailableException(String message) {
        super(message);
    }

    AiUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
