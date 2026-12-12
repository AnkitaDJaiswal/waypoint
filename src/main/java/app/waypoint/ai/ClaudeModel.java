package app.waypoint.ai;

import org.springframework.ai.anthropic.AnthropicChatModel;
import org.springframework.ai.anthropic.AnthropicChatOptions;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.stereotype.Component;

/**
 * Claude (by Anthropic) through Spring AI. Optional and off by default.
 *
 * <p>In plain words: only used after the person sets {@code ANTHROPIC_API_KEY} and picks Claude in Settings.
 * The answers here are short, so extended thinking is off and the token limit is small.
 */
@Component
class ClaudeModel extends CloudModel {

    ClaudeModel(CloudAiProperties properties) {
        super(AiProvider.CLAUDE, properties.claude(), account -> build(account, properties));
    }

    private static ChatModel build(CloudAiProperties.Account account, CloudAiProperties properties) {
        AnthropicChatOptions.Builder options = new AnthropicChatOptions.Builder();
        options.apiKey(account.apiKey());
        options.model(account.model());
        options.timeout(properties.timeout());
        options.maxRetries(properties.maxRetries());
        options.maxTokens(2000);
        options.thinkingDisabled();
        if (account.hasBaseUrl()) options.baseUrl(account.baseUrl());
        return AnthropicChatModel.builder().options(options.build()).build();
    }
}
