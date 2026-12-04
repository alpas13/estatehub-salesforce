public with sharing class NavigationMenuItemsController {
  public class NavItem {
    @AuraEnabled
    public String label;
    @AuraEnabled
    public String target;
    @AuraEnabled
    public String type;
    @AuraEnabled
    public String accessRestriction;
  }

  @AuraEnabled(cacheable=true)
  public static List<NavItem> getNavigationItems(String menuName) {
    List<NavItem> items = new List<NavItem>();
    for (NavigationMenuItem nmi : [
      SELECT Label, Target, Type, AccessRestriction, Position
      FROM NavigationMenuItem
      WHERE
        NavigationLinkSet.DeveloperName = :menuName
        AND NavigationLinkSet.NetworkId = :Network.getNetworkId()
        AND Status = 'Live'
      WITH USER_MODE
      ORDER BY Position
    ]) {
      NavItem i = new NavItem();
      i.label = nmi.Label;
      i.target = nmi.Target;
      i.type = nmi.Type;
      i.accessRestriction = nmi.AccessRestriction;
      items.add(i);
    }
    return items;
  }
}
