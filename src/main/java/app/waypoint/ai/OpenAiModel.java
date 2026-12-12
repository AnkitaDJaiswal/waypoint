package app.waypoint.ai;

import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.stereotype.Component;

/**
 * OpenAI (ChatGPT's models) through Spring AI. Optional and off by default.
 *
 * <p>In plain words: only used after the person sets {@code OPENAI_API_KEY} and picks OpenAI in Settings.
 * Temperature is left at the provider's default because OpenAI's reasoning models accept no other value.
 */
@Component
class OpenAiModel extends CloudModel {

    OpenAiModel(CloudAiProperties properties) {
        super(AiProvider.OPENAI, properties.openai(), account -> build(account, properties));
    }

    private static ChatModel build(CloudAiProperties.Account account, CloudAiProperties properties) {
        OpenAiChatOptions.Builder options = OpenAiChatOptions.builder();
        options.apiKey(account.apiKey());
        options.model(account.model());
        options.timeout(properties.timeout());
        options.maxRetries(properties.maxRetries());
        options.maxCompletionTokens(2000);
        if (account.hasBaseUrl()) options.baseUrl(account.baseUrl());
        return OpenAiChatModel.builder().options(options.build()).build();
    }
}
