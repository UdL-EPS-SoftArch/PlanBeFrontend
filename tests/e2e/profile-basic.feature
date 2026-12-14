Feature: Edit basic profile fields

  As a user
  I want to edit my basic profile information
  So that my profile is up to date with my current details

  Background:
    Given I am logged in as a user with a filled-in profile
    And I am on the profile page

  Scenario: View current basic profile information
    Then I should see my current display name
    And I should see my current bio
    And I should see my current city
    And I should see my profile avatar

  Scenario: Edit display name, bio and city
    When I click on the edit profile button
    And I enter "Updated Display Name" as display name
    And I clear the bio field
    And I enter "New City" as city
    And I submit the profile form
    Then I should see "Updated Display Name" as display name
    And I should see "New City" as city
    And I should see an empty bio field
    And I should see a success message

  Scenario: Edit avatar URL
    When I click on the edit profile button
    And I enter "https://example.com/avatar.jpg" as avatar URL
    And I submit the profile form
    Then I should see the new avatar in my profile
