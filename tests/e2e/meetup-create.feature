Feature: Crear quedada
  In order to organise a plan
  As a signed-in user
  I want to create a meetup from a complete form

  Background:
    Given I am signed in as a new meetup creator

  Scenario: Crear una quedada con los datos mínimos
    When I open the page "/meetups/new"
    Then I should see the meetup creation form
    When I fill the meetup form with the minimum data
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see the created meetup title

  Scenario: No se puede crear una quedada con una fecha pasada
    When I open the page "/meetups/new"
    And I fill the meetup form with a past start date
    And I submit the meetup form
    Then I should see the start date validation error
    And the meetup form should keep the entered data

  Scenario: La quedada creada aparece en Mis quedadas
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I submit the meetup form
    Then I should be on the created meetup detail page
    When I open the page "/me/meetups"
    Then I should see the created meetup in my meetups

  Scenario: Un error del backend no borra los datos del formulario
    When I open the page "/meetups/new"
    And I fill the meetup form with a recurrence end before the start
    And I submit the meetup form
    Then I should see the backend validation error
    And the meetup form should keep the entered data
