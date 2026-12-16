Feature: Mis quedadas
  In order to keep track of my plans
  As a registered user
  I want to see the meetups I organize and the ones I attend

  Scenario: Solo veo las quedadas que organizo
    Given a public meetup created by a test user
    And a public meetup created by the visitor user
    When I open "Mis quedadas" as the owner
    Then I should see only my organized meetup

  Scenario: Mis participaciones aparecen separadas en la pestaña Participo
    Given a public meetup created by a test user
    And a second test user
    When the visitor joins the meetup
    And I open the "Participo" tab as the visitor
    Then I should see my confirmed participation

  Scenario: La lista se actualiza después de abandonar
    Given a public meetup created by a test user
    And a second test user
    When the visitor joins the meetup
    And the visitor leaves from the meetup detail
    And I open the "Participo" tab as the visitor
    Then I should see my cancelled participation

  Scenario: La lista se actualiza al cancelar la quedada
    Given a public meetup created by a test user
    And a second test user
    When the visitor joins the meetup
    And the owner cancels the meetup from its detail
    And I open the "Participo" tab as the visitor
    Then I should see my cancelled participation

  Scenario: Los estados vacíos explican cada pestaña
    Given a fresh test user
    When I open "Mis quedadas" as that user
    Then I should see the organized empty state
    When I open the "Participo" tab as that user
    Then I should see the participating empty state
