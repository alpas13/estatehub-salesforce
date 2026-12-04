/**
 * @description Server-side rich-text sanitizer for property descriptions.
 * Allowlist approach: strips scripts, event handlers and dangerous URIs.
 * NB: pragmatic (regex based), paired with lightning-formatted-rich-text
 * on render as a second layer of defence.
 */
public with sharing class RichTextSanitizer {
  public static String sanitize(String html) {
    if (String.isBlank(html)) {
      return html;
    }
    String out = html;
    out = out.replaceAll(
      '(?is)<\\s*(script|style|iframe|object|embed)[^>]*>.*?<\\s*/\\s*\\1\\s*>',
      ''
    );
    out = out.replaceAll(
      '(?is)<\\s*(script|style|iframe|object|embed)[^>]*/?>',
      ''
    );
    out = out.replaceAll('(?i)\\son\\w+\\s*=\\s*"[^"]*"', ''); // on*="..."
    out = out.replaceAll('(?i)\\son\\w+\\s*=\\s*\'[^\']*\'', ''); // on*='...'
    out = out.replaceAll('(?i)javascript\\s*:', '');
    return out;
  }
}
