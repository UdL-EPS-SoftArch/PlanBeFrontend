@admin
Feature: Catálogo de intereses (ADMIN)
  Requiere el ADMIN de desarrollo que siembra PlanBeBackend con el perfil dev/test.

  Scenario: El ADMIN crea y elimina un interés con confirmación
    Given I open the interests catalogue as ADMIN
    When I create the interest "Interés E2E"
    Then I should see the toast "Interés creado"
    And I should see the interest in the catalogue
    When I delete the interest and confirm
    Then I should not see the interest in the catalogue

  Scenario: Una búsqueda sin resultados explica qué hacer
    Given I open the interests catalogue as ADMIN
    When I search the interests for "zzz-no-existe"
    Then I should see the message "Ningún interés coincide con la búsqueda"

  Scenario: Una persona sin rol ADMIN no ve el catálogo
    Given I register the user "curioso" with password "Azqw4321"
    And I am signed in as the user "curioso"
    When I open the page "/admin/interests"
    Then I should not see the interests catalogue
