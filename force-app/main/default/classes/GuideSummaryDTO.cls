public class GuideSummaryDTO implements Comparable {
  @AuraEnabled
  public String title;
  @AuraEnabled
  public String slug;
  @AuraEnabled
  public String excerpt;
  @AuraEnabled
  public String coverUrl;
  @AuraEnabled
  public String publishDate;

  // Oldest first, as in the design. ISO dates (yyyy-mm-dd) sort correctly as text.
  public Integer compareTo(Object other) {
    String mine = publishDate == null ? '' : publishDate;
    String theirs = ((GuideSummaryDTO) other).publishDate;
    return mine.compareTo(theirs == null ? '' : theirs);
  }
}
