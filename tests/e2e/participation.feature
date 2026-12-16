Feature: Participación en quedadas
  In order to attend the plans I like
  As a signed-in user
  I want to join meetups, know whether I have a spot and leave them when I cannot go

  Scenario: Con plazas libres, al unirme tengo plaza confirmada
    Given a public meetup with 1 spot
    And a second test user
    When I open the meetup detail page as the visitor
    And I click the join action
    Then I should see that my spot is confirmed
    And I should see the leave action

  Scenario: Si la quedada está completa, entro en la lista de espera
    Given a public meetup with 1 spot
    And another user takes the only spot
    And a second test user
    When I open the meetup detail page as the visitor
    Then the join action should offer the waiting list
    When I click the join action
    Then I should see that I am on the waiting list
    When I open the "Participo" tab as the visitor
    Then I should see my participation on the waiting list

  Scenario: Abandonar pide confirmación antes de liberar la plaza
    Given a public meetup created by a test user
    And a second test user
    And the visitor joins the meetup
    When I open the meetup detail page as the visitor
    And I click the leave action
    And I dismiss the confirmation
    Then I should see the leave action
    When I click the leave action
    And I confirm leaving the meetup
    Then I should see the join action

  Scenario: Al abandonar desde Participo, la plaza pasa a la lista de espera
    Given a public meetup with 1 spot
    And a second test user
    And the visitor joins the meetup
    And another user is on the waiting list
    When I open the "Participo" tab as the visitor
    And I leave the meetup from its card
    Then I should see my cancelled participation
    And the user on the waiting list should have a confirmed spot
