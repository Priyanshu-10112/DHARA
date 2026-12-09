package com.dhara.notice.service;

import com.dhara.common.exception.InvalidRequestException;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class NoticeGenerationService {
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{([^{}]*)}}");

    public String render(String template, Map<String,String> values) {
        var matcher = PLACEHOLDER.matcher(template);
        StringBuilder result = new StringBuilder();
        while (matcher.find()) {
            var value = values.get(matcher.group(1));
            if (value == null || value.isBlank()) throw new InvalidRequestException("Missing notice template value: " + matcher.group(1));
            matcher.appendReplacement(result, java.util.regex.Matcher.quoteReplacement(value));
        }
        matcher.appendTail(result);
        if (result.indexOf("{{") >= 0 || result.indexOf("}}") >= 0) {
            throw new InvalidRequestException("The notice contains unresolved placeholders.");
        }
        return result.toString();
    }
}
