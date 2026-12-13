@admin
Feature: Panel de moderación
  In order to keep PlanBe safe
  As an ADMIN
  I want to review the reports and resolve or dismiss them

  Scenario: El ADMIN ve los reportes abiertos con sus datos
    Given two moderation test users
    And the other user has been reported with a unique reason
    When I open the moderation panel as ADMIN
    Then I should see the report in the list with its reporter, target and status "Abierto"

  Scenario: El ADMIN resuelve un reporte y el cambio persiste
    Given two moderation test users
    And the other user has been reported with a unique reason
    When I open the moderation panel as ADMIN
    And I resolve the report
    Then I should not see the report in the list
    And the report should have status "RESOLVED"
    When I open the "Resueltos" tab of the moderation panel
    Then I should see the report in the list with its reporter, target and status "Resuelto"
    And I should not be able to change the report

  Scenario: El ADMIN descarta un reporte
    Given two moderation test users
    And the other user has been reported with a unique reason
    When I open the moderation panel as ADMIN
    And I dismiss the report
    Then I should not see the report in the list
    And the report should have status "DISMISSED"
    When I open the "Descartados" tab of the moderation panel
    Then I should see the report in the list with its reporter, target and status "Descartado"

  Scenario: El ADMIN abre el contenido reportado
    Given two moderation test users
    And the other user has been reported with a unique reason
    When I open the moderation panel as ADMIN
    And I open the reported content
    Then I should be on the profile of the other user

  Scenario: Un usuario normal no puede entrar en el panel
    Given two moderation test users
    When I open the moderation panel as a regular user
    Then I should see the access denied page
    And a regular user should get 403 when changing a report
