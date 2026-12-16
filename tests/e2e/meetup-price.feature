Feature: Precio de las quedadas
  In order to know what a plan costs
  As a signed-in user
  I want free and paid meetups to be clearly shown everywhere

  Background:
    Given I am signed in as a new meetup creator

  Scenario: Una quedada sin precio se muestra como gratis
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see "Gratis" as the meetup price
    When I open the page "/me/meetups"
    Then I should see "Gratis" as the price in my meetup card

  Scenario: El precio se muestra en euros con dos decimales
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I fill the meetup price with "12.5"
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see "12,50 €" as the meetup price
    When I open the page "/me/meetups"
    Then I should see "12,50 €" as the price in my meetup card

  Scenario: Un precio cero no se confunde con una quedada gratis
    When I open the page "/meetups/new"
    And I fill the meetup form with the minimum data
    And I fill the meetup price with "0"
    And I submit the meetup form
    Then I should be on the created meetup detail page
    And I should see "0,00 €" as the meetup price

  Scenario: Un precio negativo se rechaza en cliente
    When I open the page "/meetups/new"
    And I fill the meetup form with a negative price
    And I submit the meetup form
    Then I should see the negative price validation error
