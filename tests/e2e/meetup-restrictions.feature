Feature: Restricciones de quedadas
  In order to choose who can join a plan
  As an organiser and as a visitor
  I want to configure age and gender restrictions and understand when I do not meet them

  Background:
    Given I am signed in as a new meetup creator

  Scenario: Crear una quedada con restricciones desde el formulario
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I fill the meetup restrictions
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see the configured restrictions in the detail

  Scenario: La edad mínima no puede ser mayor que la máxima
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I fill an invalid age range
    And I submit the meetup form
    Then I should see the age range validation error

  Scenario: El organizador actualiza las restricciones con PATCH
    Given a restricted meetup created by the organiser
    When I open the meetup edit page as the owner
    Then I should see the meetup edit form
    When I change the meetup restrictions
    And I submit the meetup form
    Then I should see the meetup updated successfully
    And I should see the updated restrictions in the detail

  Scenario: Un visitante sin la edad requerida ve el motivo y no se une
    Given a restricted meetup created by the organiser
    And a visitor who is too young
    When I open the meetup detail page as the visitor
    Then I should see the configured restrictions in the detail
    And I should see the age eligibility warning
    When I click the join action
    Then I should see the backend age restriction error
    And the visitor should not have joined

  Scenario: Un visitante del género equivocado ve el motivo y no se une
    Given a restricted meetup created by the organiser
    And a visitor of a different gender
    When I open the meetup detail page as the visitor
    Then I should see the configured restrictions in the detail
    And I should see the gender eligibility warning
    When I click the join action
    Then I should see the backend gender restriction error
    And the visitor should not have joined
