Feature: Recurrencia de quedadas
  In order to repeat a plan without recreating it
  As an organiser
  I want to configure a recurring meetup and see how its occurrences relate

  Background:
    Given I am signed in as a new meetup creator

  Scenario: Crear una quedada recurrente desde el formulario
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I configure a weekly recurrence ending in 30 days
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see the weekly recurrence badge
    And I should see the automatic recurrence explanation

  Scenario: La última fecha de repetición no puede ser anterior al inicio
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I configure a recurrence ending before the start
    And I submit the meetup form
    Then I should see the recurrence end validation error

  Scenario: El detalle enlaza la ocurrencia anterior
    Given a finished recurring meetup with its next occurrence
    When I open the next occurrence detail page
    Then I should see the weekly recurrence badge
    And I should see the link to the previous occurrence
    When I click the previous occurrence link
    Then I should be on the previous occurrence detail page
