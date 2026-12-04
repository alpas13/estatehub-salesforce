@isTest
private class RichTextSanitizerTest {
  @isTest
  static void stripsDangerousMarkup() {
    String dirty =
      '<p>Nice</p><script>alert(1)</script>' +
      '<a href="javascript:alert(2)" onclick="x()">l</a>';
    String clean = RichTextSanitizer.sanitize(dirty);
    System.assert(
      !clean.containsIgnoreCase('<script'),
      'script must be removed'
    );
    System.assert(
      !clean.containsIgnoreCase('onclick'),
      'event handler must be removed'
    );
    System.assert(
      !clean.containsIgnoreCase('javascript:'),
      'javascript URI must be removed'
    );
    System.assert(clean.contains('<p>Nice</p>'), 'safe markup must be kept');
  }

  @isTest
  static void sanitizesOnSave() {
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    p.Description__c = '<b>ok</b><script>bad()</script>';
    insert p;
    String stored = [
      SELECT Description__c
      FROM Property__c
      WHERE Id = :p.Id
    ]
    .Description__c;
    System.assert(
      !stored.containsIgnoreCase('<script'),
      'trigger must sanitize on save'
    );
  }
}
