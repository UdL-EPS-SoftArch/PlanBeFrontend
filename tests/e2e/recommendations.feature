Feature: Recomendaciones
  In order to find plans that suit me without searching
  As a signed-in user
  I want to see meetups recommended from my city and interests

  Scenario: Un visitante anónimo no ve recomendaciones
    Given I open the main page
    Then I should not see the recommendations section

  Scenario: Sin ciudad ni intereses, la home invita a completar el perfil
    Given a signed-in user without city
    When I open the main page
    Then I should be asked to add my city and an interest
    And the recommendations should link to my profile

  Scenario: Con ciudad pero sin intereses, se pide al menos un interés
    Given a signed-in user living in a test city
    When I open the main page
    Then I should be asked to add an interest

  Scenario: La página de recomendaciones explica el mismo motivo
    Given a signed-in user living in a test city
    When I open the page "/meetups/recommended"
    Then I should see the heading "Recomendadas para ti"
    And I should be asked to add an interest

  Scenario: La página de recomendaciones exige sesión
    When I open the page "/meetups/recommended"
    Then I should be on the login page with next "/meetups/recommended"
