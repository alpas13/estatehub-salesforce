// Assigns the seed agent to every second property (ordered by slug), only where Agent__c is empty.
// __AGENT_USERNAME__ is substituted by scripts/orgInit.sh before execution.
String agentUsername = '__AGENT_USERNAME__';

List<User> agents = [
  SELECT Id
  FROM User
  WHERE Username = :agentUsername AND IsActive = TRUE
  LIMIT 1
];
if (agents.isEmpty()) {
  throw new IllegalArgumentException(
    'Seed agent user not found: ' + agentUsername
  );
}

List<Property__c> properties = [
  SELECT Id, Agent__c
  FROM Property__c
  WHERE Slug__c != NULL
  ORDER BY Slug__c
];
List<Property__c> changed = new List<Property__c>();
for (Integer i = 0; i < properties.size(); i += 2) {
  if (properties[i].Agent__c == null) {
    properties[i].Agent__c = agents[0].Id;
    changed.add(properties[i]);
  }
}
update changed;
System.debug('Property agent seed done: updated=' + changed.size());
